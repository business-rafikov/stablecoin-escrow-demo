import { network } from "hardhat";
import { getAddress } from "viem";

// Set TOKEN_ADDRESS to use an existing coin. Otherwise a worthless demo coin is deployed.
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
