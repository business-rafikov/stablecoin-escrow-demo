import { network } from "hardhat";
import { invoiceHash, invoiceKey } from "../local/libs/invoice.ts";

export const DAY = 24 * 60 * 60;
export const AMOUNT = 1_000_000_001n; // 1,000.000001 dUSD: odd, so that rounding shows
export const DELIVERY_TIME = 30 * DAY;
export const ARBITRATION = 14 * DAY;
export const KEY = invoiceKey("ACME-2027-7K9M-X2QT-4HWD-R8VB");
export const KEY_2 = invoiceKey("ACME-2027-7K9M-X2QT-4HWD-R8VC");
export const HASH = invoiceHash(new TextEncoder().encode("invoice"));

/** A fresh blockchain with a coin, an escrow and named wallets. */
export async function setup() {
  const connection = await network.create();
  const { viem, networkHelpers } = connection;
  const client = await viem.getPublicClient();
  const [buyer, supplier, arbiter, stranger, supplier2] = await viem.getWalletClients();
  const token = await viem.deployContract("DemoStablecoin");
  const escrow = await viem.deployContract("SupplierEscrow", [token.address]);
  await token.write.mint([buyer!.account.address, AMOUNT * 1000n]);
  await token.write.approve([escrow.address, AMOUNT * 1000n]);

  const time = networkHelpers.time;
  /** The next transaction is executed at exactly this time. */
  const at = (timestamp: number | bigint) => time.setNextBlockTimestamp(timestamp);
  const by = (wallet: { account: { address: `0x${string}` } } | undefined) => ({
    account: wallet!.account.address,
  });
  const order = (id: bigint) => escrow.read.getOrder([id]);
  const addr = (wallet: { account: { address: `0x${string}` } } | undefined) =>
    wallet!.account.address;

  async function create(options: { supplier?: `0x${string}`; amount?: bigint } = {}) {
    const deadline = (await time.latest()) + DELIVERY_TIME;
    await escrow.write.createOrder([
      options.supplier ?? addr(supplier),
      addr(arbiter),
      options.amount ?? AMOUNT,
      deadline,
      ARBITRATION,
    ]);
    return { id: await escrow.read.orderCount(), deadline };
  }
  async function funded(options = {}) {
    const created = await create(options);
    await escrow.write.fund([created.id]);
    return created;
  }
  async function delivered(key = KEY) {
    const created = await funded();
    await escrow.write.markDelivered([created.id, key, HASH], by(supplier));
    return { ...created, deliveredAt: await time.latest() };
  }
  async function reminded() {
    const result = await delivered();
    await at(result.deliveredAt + 7 * DAY);
    await escrow.write.recordReminder([result.id], by(stranger));
    await at(result.deliveredAt + 14 * DAY);
    await escrow.write.recordReminder([result.id], by(stranger));
    return { ...result, reviewEnd: result.deliveredAt + 21 * DAY };
  }
  async function disputed() {
    const result = await delivered();
    await escrow.write.openDispute([result.id]);
    return { ...result, arbitrationEnd: (await time.latest()) + ARBITRATION };
  }

  return {
    viem,
    client,
    time,
    at,
    by,
    addr,
    order,
    token,
    escrow,
    connection,
    buyer: buyer!,
    supplier: supplier!,
    arbiter: arbiter!,
    stranger: stranger!,
    supplier2: supplier2!,
    create,
    funded,
    delivered,
    reminded,
    disputed,
  };
}
