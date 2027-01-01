/**
 * Settings shared by the order tool and the notifier.
 *
 * Reads .env, connects to the network and opens the contact list of the configured escrow contract.
 */

import { existsSync } from "node:fs";
import { createPublicClient, createWalletClient, getAddress, http } from "viem";
import { ContactBook } from "./contacts.ts";

/** Settings shared by the command-line tools, from .env or the environment. */
export async function loadSettings() {
  if (existsSync(".env")) {
    process.loadEnvFile(".env");
  }
  const { RPC_URL = "http://127.0.0.1:8545", ESCROW_ADDRESS, CONFIRMATIONS } = process.env;
  if (!ESCROW_ADDRESS) {
    throw new Error("ESCROW_ADDRESS is not set. See .env.example.");
  }

  for (const name of ["CONFIRMATIONS", "POLL_SECONDS", "START_BLOCK"]) {
    if (process.env[name] && !/^\d+$/.test(process.env[name])) {
      throw new Error(`${name} must be a whole number.`);
    }
  }

  const confirmations = BigInt(CONFIRMATIONS || 0);
  const escrow = getAddress(ESCROW_ADDRESS);
  const publicClient = createPublicClient({ transport: http(RPC_URL) });
  if (!(await publicClient.getCode({ address: escrow }))) {
    throw new Error(
      `There is no contract at ${escrow}. After restarting the local blockchain, delete the data ` +
        'folder and run "npm run deploy:local" again.',
    );
  }
  const walletClient = createWalletClient({ transport: http(RPC_URL) });
  const contacts = new ContactBook("data/contacts.json", await publicClient.getChainId(), escrow);
  return { escrow, publicClient, walletClient, contacts, confirmations };
}
