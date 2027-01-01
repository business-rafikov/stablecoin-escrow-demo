import { setTimeout as sleep } from "node:timers/promises";
import { getAddress } from "viem";
import { escrowAbi } from "../src/abi.ts";
import { mailerFromEnv } from "../src/mailer.ts";
import { Notifier } from "../src/notifier.ts";
import { loadSettings } from "../src/settings.ts";

const { escrow, publicClient, walletClient, contacts } = await loadSettings();
const { START_BLOCK, CONFIRMATIONS, REMINDER_ACCOUNT, POLL_SECONDS } = process.env;

const notifier = new Notifier({
  client: publicClient,
  escrow,
  contacts,
  send: mailerFromEnv(process.env),
  statePath: `data/notifier-${await publicClient.getChainId()}-${escrow.toLowerCase()}.json`,
  startBlock: BigInt(START_BLOCK || 0),
  confirmations: BigInt(CONFIRMATIONS || 0),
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
        await publicClient.waitForTransactionReceipt({ hash });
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
  await sleep(Number(POLL_SECONDS || 15) * 1000);
}
