import { parseEventLogs, type Account, type Address, type PublicClient, type WalletClient } from "viem";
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

/** Creates an order only once all three emails are known, then stores them privately. */
export async function createOrder(
  clients: { publicClient: PublicClient; walletClient: WalletClient },
  escrow: Address,
  buyer: Account | Address,
  contacts: ContactBook,
  request: OrderRequest,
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
  const receipt = await clients.publicClient.waitForTransactionReceipt({ hash });
  const [created] = parseEventLogs({ abi: escrowAbi, eventName: "OrderCreated", logs: receipt.logs });
  if (receipt.status !== "success" || !created) {
    throw new Error(`Order creation failed: ${hash}`);
  }

  contacts.set(created.args.orderId, emails);
  return created.args.orderId;
}
