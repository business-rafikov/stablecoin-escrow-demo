# How it works in the real world

Background for readers new to blockchains. The demo simulates all of this inside one computer.

## The network

A blockchain is thousands of independent computers that each keep a full copy of the same data and check each other's work. On Ethereum, one of them adds a new block of requests about every 12 seconds. The others run the same requests and reject a block that breaks the rules.

| Thing | Where it physically is |
|---|---|
| The contract and its orders | On the disks of all the network's computers |
| The stablecoins | In a table of balances inside another contract, the coin |
| The dollars behind a coin | With the company that issues it |
| A wallet | A secret key on someone's phone, computer or hardware device. It signs requests and holds no money |
| Invoices, emails and the notifier | On our own computer or server, outside the blockchain |

## One payment

1. Alice's device signs "deposit for order 5" with her secret key. The key never leaves the device.
2. The request spreads through the network and is placed in a block.
3. Every computer runs the contract, which checks that it is Alice's order and that she has the money.
4. The balances change on all computers: Alice's goes down, the escrow contract's goes up.
5. Ben delivers, Alice approves, and Ben withdraws. Each step is another signed request.
6. Ben can sell the coins at an exchange and receive ordinary money in his bank account.

Every request costs its sender a network fee. The contract is passive: nothing happens until someone sends a request.

## Launching the contract

- **Once, not per deal.** The code is sent to the network a single time. Every deal is then a new order inside it. Another launch is needed only for another coin, another network or changed rules.
- **The code can't be changed afterwards.** Later requests contain only the contract address, the action and its details.
- **Anyone can use it.** Knowing the address is enough to send requests, but each action checks who signed. A stranger can't approve, withdraw or decide for others.

Who should launch it is described in the [README](../README.md#who-launches-the-contract).

## Four kinds of address and number

| Name | Identifies | Looks like |
|---|---|---|
| RPC URL | The network computer we connect to | `http://127.0.0.1:8545` locally, `https://…` otherwise |
| Chain ID | The network itself | 1 for Ethereum, 11155111 for the Sepolia test network, 31337 for the local chain |
| Contract address | Our escrow on that network | `0x9fe4…a6e0` |
| Order number | One deal inside the contract | `5` |

- An RPC URL usually comes from a provider such as Infura or Alchemy. It often contains a personal access key, so keep it private.
- The contract address is assigned at launch and printed by the launch command. It is calculated from the launching wallet and the number of transactions that wallet has sent. A fresh local chain therefore usually gives the same address again.
- The buyer, supplier and arbiter all need the contract address and the order number.

**Current limit:** the project can launch only to the local chain.

## Who can see the code

| Form | Visible to |
|---|---|
| Machine instructions, which the network executes | Everyone, once launched on a public network |
| Readable Solidity code | Whoever the owner allows. The repository was private on 1 January 2027 |

Specialists can work out most of a contract's behaviour from its machine instructions, so a contract must never contain secrets. Its protection comes from its rules and the users' keys. For real use, the readable code should be published, so that suppliers can check the rules. See also [this project's own licence](legal-notes.md#this-projects-own-licence).

## Existing trusted contracts

Widely used contracts exist for coins (USDC, USDT), shared wallets (Safe), exchange (Uniswap) and lending (Aave). Most coins on these networks follow a common standard, ERC-20, which our contract relies on. Trust in them comes from published code, audits, and years of use, and is never complete.

For supplier escrow, we know of no accepted standard contract. The market has not been researched. Before using this contract with real money, compare it with existing audited escrow services.
