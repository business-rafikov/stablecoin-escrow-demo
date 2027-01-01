/**
 * Launches the escrow contract. This is done once per coin and network, not once per order.
 *
 * Uses the coin at TOKEN_ADDRESS, or launches a worthless demo coin if that is not set. Prints the
 * ESCROW_ADDRESS and START_BLOCK that the order tool and the notifier need in .env.
 *
 * Usage: npm run deploy:local
 * Needs: a local blockchain started with "npm run node".
 */
import { network } from "hardhat";
import { getAddress } from "viem";

const { viem } = await network.create();
const publicClient = await viem.getPublicClient();
const [deployer] = await viem.getWalletClients();
if (!deployer) {
  throw new Error("The network offers no wallet to deploy from.");
}

let token = process.env.TOKEN_ADDRESS ? getAddress(process.env.TOKEN_ADDRESS) : undefined;
if (!token) {
  const coin = await viem.deployContract("DemoStablecoin");
  await coin.write.mint([deployer.account.address, 1_000_000_000_000n]);
  token = coin.address;
  console.log(`Demo coin: ${token} (1,000,000 dUSD created for ${deployer.account.address})`);
}
const startBlock = await publicClient.getBlockNumber();
const escrow = await viem.deployContract("SupplierEscrow", [token]);
console.log(`ESCROW_ADDRESS=${escrow.address}\nSTART_BLOCK=${startBlock}`);
