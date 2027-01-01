/**
 * Plays four example orders from start to finish and prints every step:
 *
 * 1. The buyer approves the delivery.
 * 2. A duplicate invoice is refused, and the buyer is refunded after the deadline.
 * 3. The buyer stays silent, gets two reminders, and the supplier is paid.
 * 4. The buyer disputes, the supplier's wallet is frozen for a while, and the arbiter splits the
 *    amount.
 *
 * Everything runs on a temporary blockchain inside this program, which disappears at the end.
 * No real money is used, and emails are only printed.
 *
 * Usage: npm run demo
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { network } from "hardhat";
import { formatUnits, parseUnits, type PublicClient, type WalletClient } from "viem";
import { ContactBook } from "../libs/contacts.ts";
import { generateInvoiceNumber, invoiceHash, invoiceKey } from "../libs/invoice.ts";
import { Notifier } from "../server/notifier.ts";
import { createOrder } from "../libs/orders.ts";

const DAY = 24 * 60 * 60;
const AMOUNT = parseUnits("1000", 6);
const { viem, networkHelpers } = await network.create();
const { time } = networkHelpers;
const client = await viem.getPublicClient();
const [buyer, supplier, arbiter] = await viem.getWalletClients();
if (!buyer || !supplier || !arbiter) {
  throw new Error("The demo needs three wallets.");
}
const asSupplier = { account: supplier.account };
const asArbiter = { account: arbiter.account };

const coin = await viem.deployContract("DemoStablecoin");
const escrow = await viem.deployContract("SupplierEscrow", [coin.address]);
await coin.write.mint([buyer.account.address, AMOUNT * 10n]);
await coin.write.approve([escrow.address, AMOUNT * 10n]);

const folder = mkdtempSync(join(tmpdir(), "escrow-demo-"));
const contacts = new ContactBook(
  join(folder, "contacts.json"),
  await client.getChainId(),
  escrow.address,
);
const notifier = new Notifier({
  client: client as PublicClient,
  escrow: escrow.address,
  contacts,
  statePath: join(folder, "state.json"),
  send: async ({ to, subject }) => console.log(`   email to ${to}: ${subject}`),
  reminderCheckMs: 0,
  recordReminder: async (id) => void (await escrow.write.recordReminder([id])),
});

const title = (text: string) => console.log(`\n=== ${text}`);
const step = (text: string) => console.log(` - ${text}`);
const balances = async () => {
  const of = async (address: `0x${string}`) => formatUnits(await coin.read.balanceOf([address]), 6);
  step(
    `Balances in dUSD: buyer ${await of(buyer.account.address)}, supplier ${await of(supplier.account.address)}, escrow ${await of(escrow.address)}`,
  );
};

async function fundedOrder() {
  const id = await createOrder(
    { publicClient: client as PublicClient, walletClient: buyer as WalletClient },
    escrow.address,
    buyer!.account,
    contacts,
    {
      supplier: supplier!.account.address,
      arbiter: arbiter!.account.address,
      amount: AMOUNT,
      deliveryDeadline: (await time.latest()) + 30 * DAY,
      arbitrationPeriod: 14 * DAY,
      emails: {
        buyer: "buyer@rafikov.com",
        supplier: "supplier@rafikov.com",
        arbiter: "arbiter@rafikov.com",
      },
    },
  );
  await escrow.write.fund([id]);
  step(`Order ${id} created and 1000 dUSD locked`);
  await notifier.run();
  return id;
}

async function deliver(id: bigint, number = generateInvoiceNumber("ACME")) {
  const document = invoiceHash(new TextEncoder().encode(`Invoice ${number}: 1000 dUSD`));
  await escrow.write.markDelivered([id, invoiceKey(number), document], asSupplier);
  step(`Supplier marked delivery with invoice ${number}`);
  await notifier.run();
  return number;
}

try {
  title("1. Buyer approves");
  const first = await fundedOrder();
  const invoice = await deliver(first);
  await escrow.write.approve([first]);
  await escrow.write.withdraw([first], asSupplier);
  step("Buyer approved, supplier withdrew");
  await balances();

  title("2. Same invoice again, then the deadline passes and the buyer is refunded");
  const second = await fundedOrder();
  try {
    await deliver(second, invoice.toLowerCase());
    throw new Error("The duplicate invoice was accepted.");
  } catch (error) {
    if (!String(error).includes("DuplicateInvoice")) {
      throw error;
    }
    step(`Invoice ${invoice.toLowerCase()} refused: already used`);
  }
  await time.increase(31 * DAY);
  await escrow.write.refund([second]);
  step("Nothing delivered by the deadline, buyer took the money back");
  await balances();

  title("3. Buyer stays silent: two reminders, then payment");
  const third = await fundedOrder();
  await deliver(third);
  for (const day of [7, 14]) {
    await time.increase(7 * DAY);
    step(`Day ${day}`);
    await notifier.run();
  }
  await time.increase(7 * DAY + 1);
  await escrow.write.releaseAfterReview([third]);
  await escrow.write.withdraw([third], asSupplier);
  step("Day 21 passed without a dispute, supplier withdrew");
  await balances();

  title("4. Dispute, coin freeze and the arbiter's split");
  const fourth = await fundedOrder();
  await deliver(fourth);
  await escrow.write.openDispute([fourth]);
  step("Buyer opened a dispute");
  await notifier.run();
  await coin.write.setFrozen([supplier.account.address, true]);
  step("The coin issuer froze the supplier's wallet");
  await notifier.run();
  await escrow.write.resolveDispute([fourth, parseUnits("400", 6)], asArbiter);
  step("Arbiter awarded 400 to the supplier and 600 to the buyer");
  await notifier.run();
  await escrow.write.withdraw([fourth]);
  step("Buyer withdrew; the frozen supplier's 400 stays in escrow");
  await coin.write.setFrozen([supplier.account.address, false]);
  await escrow.write.withdraw([fourth], asSupplier);
  step("After the freeze was lifted, the supplier withdrew");
  await balances();
} finally {
  rmSync(folder, { recursive: true });
}
