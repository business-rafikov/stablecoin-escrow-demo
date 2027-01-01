# Operating guide

Everything here runs on one local computer. What happens in which order is described in the [sequence of operations](sequence.md).

Needs Node.js 22.18 or newer. Install the exact tested versions first:

```bash
npm ci
```

## Commands

| Command | Purpose |
|---|---|
| `npm run demo` | Play four example orders (`local/demo/index.ts`) |
| `npm test` | Run all tests |
| `npm run typecheck` | Build, then check the code's types |
| `npm run invoice -- generate ACME 2027` | Create an invoice number (`local/tools/invoice.ts`) |
| `npm run invoice -- check NUMBER [FILE]` | Show the standard form, fingerprint and document hash |
| `npm run sbom` | Renew the list of indirect components in the SBOM (`local/tools/sbom.ts`) |
| `npm run node` | Start a local blockchain |
| `npm run deploy:local` | Deploy the demo coin and escrow to it (`local/tools/deploy.ts`) |
| `npm run order -- order.example.json` | Create an order with all three emails (`local/tools/create-order.ts`) |
| `npm run notifier` | Watch the escrow and send or print emails (`local/server/index.ts`) |

## Try the notifier locally

1. In one terminal, run `npm run node`.
2. In a second one, run `npm run deploy:local`.
3. Copy `.env.example` to `.env`, and enter the printed `ESCROW_ADDRESS` and `START_BLOCK`.
4. Run `npm run order -- order.example.json`, then `npm run notifier`.

After restarting the local blockchain, delete the `data` folder, which describes the previous chain, and continue from step 2. The tools warn you if the contract is missing or the saved progress is ahead of the blockchain.

The order tool and notifier use wallets managed by the connected node, as the local chain offers. They never ask for a private key. A public network would need a wallet connection, which is not built.

## Order numbers and confirmations

Each local chain is private, so two people running the demo both have an order 1, and these orders are unrelated.

On a shared network, the contract is deployed once. The network puts all requests into one sequence, and order numbers follow that sequence. Very recent blocks can occasionally be replaced, which could swap the numbers of two new orders.

The order tool therefore waits for `CONFIRMATIONS` further blocks, reads the number again, and only then stores the emails under it. The notifier waits equally long before it trusts an event.

- **Public networks:** set 12 or more.
- **Local chain:** keep 0. It creates no blocks by itself, so waiting would not end.
- **After 30 minutes without confirmation,** the tool stops and stores no emails. The order may still be created, so check before creating another.

Wait for the tool to print the order number before depositing money.

## Solidity 0.8.39

Solidity is the language of the contract. Its compiler turns the readable code into the instructions a blockchain executes.

- **The version number:** `0.8` is the language generation, and `39` is the release within it.
- **Why exactly one release:** another compiler release can produce different instructions. Fixing it means that the tested program is the deployed program, and that others can verify it. The contract refuses to compile with any other version.
- **Why the 0.8 generation:** calculations that exceed a number's limits stop with an error instead of silently giving a wrong amount.
- **Why not 0.9.0:** it starts a new generation that may change the language. The OpenZeppelin library used here declares support for 0.8 only and doesn't compile with it.
- **Target:** instructions are limited to Ethereum's "Cancun" generation, so that more networks can run them.

The compiler comes from the npm package `solc`, fixed to the same version.

## Dependencies

`package-lock.json` fixes every version. Two indirect build tools, `zod` and `tmp`, are raised to versions without known vulnerabilities by `overrides` in `package.json`. `npm audit` reported none on 1 January 2027.

## Testing on GitHub

`.github/workflows/test.yml` runs on every commit to `main`, and by hand from the repository's **Actions** tab.

| Job | Checks |
|---|---|
| Build, tests and demo | Clean installation, build, types, all tests and the demo |
| Known library vulnerabilities | `npm audit`, for serious problems. It can fail without any change here, when a problem in a library becomes known |

- It uses no secrets, sends no emails and launches nothing on a public network.
- A failure doesn't block the commit, because it is already on `main`. Fix it with the next commit.
- The brackets and folder rules are ordinary tests in `test/rules.test.ts`, so `npm test` checks them locally too.
