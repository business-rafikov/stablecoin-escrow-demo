/**
 * Demonstrates the notifications. It runs locally, like the rest of the project. The folder is
 * called "server" because a real service would run this part permanently on a server.
 *
 * Checks the escrow contract and its coin every minute, and emails the buyer, supplier and arbiter
 * about deposits, deliveries, reminders, disputes and coin freezes.
 *
 * A contract cannot send emails or act on its own, so this program must keep running. It remembers
 * its progress in the data folder, catches up after a restart and retries failed emails. With
 * REMINDER_ACCOUNT set, it also records due reminders on the blockchain. Without email settings, it
 * prints the messages instead.
 *
 * Usage: npm run notifier (stop with Ctrl+C)
 * Needs: a running network and ESCROW_ADDRESS in .env. See .env.example for all settings.
 */
import { setTimeout as sleep } from "node:timers/promises";
import { getAddress } from "viem";
import { escrowAbi } from "../libs/abi.ts";
import { loadSettings } from "../libs/settings.ts";
import { mailerFromEnv } from "./mailer.ts";
import { Notifier } from "./notifier.ts";

const { escrow, publicClient, walletClient, contacts, confirmations } = await loadSettings();
const { START_BLOCK, REMINDER_ACCOUNT, POLL_SECONDS } = process.env;

const notifier = new Notifier({
  client: publicClient,
  escrow,
  contacts,
  send: mailerFromEnv(process.env),
  statePath: `data/notifier-${await publicClient.getChainId()}-${escrow.toLowerCase()}.json`,
  startBlock: BigInt(START_BLOCK || 0),
  confirmations,
  recordReminder: REMINDER_ACCOUNT
    ? async (orderId) => {
        const hash = await walletClient.writeContract({
          address: escrow,
          abi: escrowAbi,
          functionName: "recordReminder",
          args: [orderId],
          account: getAddress(REMINDER_ACCOUNT),
          chain: null,
        });
        const { status } = await publicClient.waitForTransactionReceipt({ hash });
        if (status !== "success") {
          throw new Error(`The network rejected transaction ${hash}.`);
        }
      }
    : undefined,
});

console.log(`Watching escrow ${escrow}. Press Ctrl+C to stop.`);
while (true) {
  try {
    await notifier.run();
  } catch (error) {
    console.error(`Round failed, will retry. ${(error as Error).message.split("\n")[0]}`);
  }
  await sleep(Math.max(1, Number(POLL_SECONDS || 60)) * 1000);
}
