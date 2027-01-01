/**
 * Creates orders together with their contacts.
 *
 * Refuses to create an order until all three emails are known. It then waits until the network has
 * confirmed the order number, because very recent blocks can be replaced, and stores the emails
 * under that number.
 */

import { setTimeout as sleep } from "node:timers/promises";
import {
  parseEventLogs,
  TransactionReceiptNotFoundError,
  type Account,
  type Address,
  type Hash,
  type PublicClient,
  type TransactionReceipt,
  type WalletClient,
} from "viem";
import { escrowAbi } from "./abi.ts";
import { requireContacts, type ContactBook, type Role } from "./contacts.ts";

export interface OrderRequest {
  supplier: Address;
  arbiter: Address;
  /** In the coin's smallest unit. */
  amount: bigint;
  /** Unix time in seconds. */
  deliveryDeadline: number;
  /** In seconds. */
  arbitrationPeriod: number;
  emails: Partial<Record<Role, string>>;
}

export interface WaitOptions {
  /**
   * Blocks to wait on top of the order's own before trusting its number.
   * Use more than 0 on public networks.
   */
  confirmations?: bigint;
  timeoutMs?: number;
}

/**
 * Waits until enough blocks follow the transaction. The receipt is read again every time, because
 * the network can replace recent blocks and so give the order another number.
 */
async function waitForFinalReceipt(
  client: PublicClient,
  hash: Hash,
  { confirmations = 0n, timeoutMs = 30 * 60 * 1000 }: WaitOptions,
): Promise<TransactionReceipt> {
  const giveUpAt = Date.now() + timeoutMs;
  while (true) {
    const latest = await client.getBlockNumber({ cacheTime: 0 });
    try {
      const receipt = await client.getTransactionReceipt({ hash });
      if (latest >= receipt.blockNumber + confirmations) {
        return receipt;
      }
    } catch (error) {
      // Not in a block yet, or no longer after a replacement: keep waiting.
      if (!(error instanceof TransactionReceiptNotFoundError)) {
        throw error;
      }
    }
    if (Date.now() >= giveUpAt) {
      throw new Error(
        `Transaction ${hash} is not confirmed yet, so no emails were stored. ` +
          "The order may still be created. Check it before creating another one.",
      );
    }
    await sleep(client.pollingInterval);
  }
}

/** Creates an order only once all three emails are known, then stores them privately. */
export async function createOrder(
  clients: { publicClient: PublicClient; walletClient: WalletClient },
  escrow: Address,
  buyer: Account | Address,
  contacts: ContactBook,
  request: OrderRequest,
  wait: WaitOptions = {},
): Promise<bigint> {
  const emails = requireContacts(request.emails);
  contacts.checkWritable();

  const hash = await clients.walletClient.writeContract({
    address: escrow,
    abi: escrowAbi,
    functionName: "createOrder",
    args: [
      request.supplier,
      request.arbiter,
      request.amount,
      request.deliveryDeadline,
      request.arbitrationPeriod,
    ],
    account: buyer,
    chain: clients.walletClient.chain ?? null,
  });
  const receipt = await waitForFinalReceipt(clients.publicClient, hash, wait);
  const [created] = parseEventLogs({
    abi: escrowAbi,
    eventName: "OrderCreated",
    logs: receipt.logs,
  });
  if (receipt.status !== "success" || !created) {
    throw new Error(`Order creation failed: ${hash}`);
  }

  contacts.set(created.args.orderId, emails);
  return created.args.orderId;
}
