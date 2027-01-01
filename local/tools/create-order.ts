/**
 * Creates an order in the escrow contract on behalf of the buyer.
 *
 * Reads the terms from a JSON file and refuses to continue unless the emails of the buyer, supplier
 * and arbiter are all present. After the configured confirmations, it stores the emails in
 * data/contacts.json on this computer, never on the blockchain. It does not deposit any money.
 *
 * Usage: npm run order -- order.example.json
 * Needs: a running network and ESCROW_ADDRESS in .env. The buyer's wallet must be managed by the
 * connected node, as on the local chain.
 */
import { readFileSync } from "node:fs";
import { erc20Abi, getAddress, parseUnits } from "viem";
import { escrowAbi } from "../libs/abi.ts";
import { createOrder } from "../libs/orders.ts";
import { loadSettings } from "../libs/settings.ts";

const DAY = 24 * 60 * 60;
const path = process.argv[2];
if (!path) {
  throw new Error("Usage: npm run order -- ORDER_FILE (see order.example.json)");
}
const input = JSON.parse(readFileSync(path, "utf8"));
for (const field of ["deliveryDays", "arbitrationDays"]) {
  if (!Number.isInteger(input[field]) || input[field] < 1) {
    throw new Error(`${field} must be a whole number of days.`);
  }
}
if (typeof input.amount !== "string" || !/^\d+(\.\d+)?$/.test(input.amount)) {
  throw new Error('amount must be written in quotes, such as "1250.00".');
}

const { escrow, publicClient, walletClient, contacts, confirmations } = await loadSettings();
const token = await publicClient.readContract({
  address: escrow,
  abi: escrowAbi,
  functionName: "token",
});
const decimals = await publicClient.readContract({
  address: token,
  abi: erc20Abi,
  functionName: "decimals",
});
if ((input.amount.split(".")[1] ?? "").length > decimals) {
  throw new Error(`amount has more than the coin's ${decimals} decimal places.`);
}
const { timestamp } = await publicClient.getBlock();

if (confirmations > 0n) {
  console.log(
    `Creating the order, then waiting for ${confirmations} more blocks. Keep this running.`,
  );
}
const orderId = await createOrder(
  { publicClient, walletClient },
  escrow,
  getAddress(input.buyer),
  contacts,
  {
    supplier: getAddress(input.supplier),
    arbiter: getAddress(input.arbiter),
    amount: parseUnits(input.amount, decimals),
    deliveryDeadline: Number(timestamp) + input.deliveryDays * DAY,
    arbitrationPeriod: input.arbitrationDays * DAY,
    emails: input.emails,
  },
  { confirmations },
);
console.log(
  `Order ${orderId} created. Emails are stored in data/contacts.json on this computer only.`,
);
