import { readFileSync } from "node:fs";
import { erc20Abi, getAddress, parseUnits } from "viem";
import { escrowAbi } from "../src/abi.ts";
import { createOrder } from "../src/orders.ts";
import { loadSettings } from "../src/settings.ts";

const DAY = 24 * 60 * 60;
const path = process.argv[2];
if (!path) {
  throw new Error("Usage: npm run order -- ORDER_FILE (see order.example.json)");
}
const input = JSON.parse(readFileSync(path, "utf8"));

const { escrow, publicClient, walletClient, contacts, confirmations } = await loadSettings();
const token = await publicClient.readContract({ address: escrow, abi: escrowAbi, functionName: "token" });
const decimals = await publicClient.readContract({ address: token, abi: erc20Abi, functionName: "decimals" });
const { timestamp } = await publicClient.getBlock();

if (confirmations > 0n) {
  console.log(`Creating the order, then waiting for ${confirmations} more blocks. Keep this running.`);
}
const orderId = await createOrder({ publicClient, walletClient }, escrow, getAddress(input.buyer), contacts, {
  supplier: getAddress(input.supplier),
  arbiter: getAddress(input.arbiter),
  amount: parseUnits(input.amount, decimals),
  deliveryDeadline: Number(timestamp) + input.deliveryDays * DAY,
  arbitrationPeriod: input.arbitrationDays * DAY,
  emails: input.emails,
}, { confirmations });
console.log(`Order ${orderId} created. Emails are stored in data/contacts.json on this computer only.`);
