# Stablecoin escrow for supplier payments

Demo project: a smart contract that holds a buyer's stablecoins and pays the supplier by fixed rules, executed on a blockchain. No real money. Everything is for local use and testing. All requirements below are implemented unless marked otherwise.

## Contract requirements

- **Order:** stores the buyer, supplier, arbiter, amount and deadlines. The three parties must be different.
- **Lock:** the buyer deposits the exact amount in stablecoins. An order without a deposit can be cancelled.
- **Delivery:** the supplier marks it as delivered by the deadline and records the invoice document's hash and the invoice number's fingerprint.
- **Release:** the buyer approves, or the review ends without a dispute. The supplier then withdraws the money.
- **Review:** two reminders, the first at least 7 days after delivery and the second at least 7 days after the first. The review ends 7 days after the second. Without both reminders, there is no release without approval.
- **Dispute:** the buyer can dispute until the review ends. The arbiter splits the amount between buyer and supplier, and can't send it anywhere else.
- **Silent arbiter:** after the arbitration period, the amount is split 50/50. An odd smallest unit goes to the buyer.
- **Refund:** if nothing is delivered by the deadline, the buyer takes the money back.
- **Duplicates:** the same supplier and invoice number can't be paid twice. A number counts as used when delivery is marked, and is free again if the arbiter awards the supplier nothing.
- **Limits:** delivery deadline at most 365 days ahead, arbitration period 7 to 90 days.
- **Control:** one fixed coin per contract. No owner, fee, pause or upgrade.

## Tool requirements

- **Invoice numbers:** `PREFIX-YEAR-XXXX-XXXX-XXXX-XXXX` with a random part, converted to one standard form before the fingerprint is calculated.
- **Emails:** required for all three parties when the order tool creates an order. Stored in a private local file, **never on the blockchain or in Git**.
- **Confirmations:** the order tool and notifier wait for a configured number of blocks before trusting an order number or event.
- **Notifier:** emails the buyer, supplier and arbiter about the locked deposit (with contract address and terms), delivery, both reminders, disputes and coin freezes. Failed emails are retried.
- **Email provider:** any SMTP provider, by configuration only. Without configuration, messages are printed.
- **Sample email addresses:** use `rafikov.com`.

## Working rules

- Propose a plan and wait for explicit approval before starting new work.
- Commit directly to `main`. No separate branches or pull requests.
- GitHub tests every commit to `main` (`.github/workflows/test.yml`). **Ask for approval before extending what runs on GitHub.**
- Write all code yourself. Do not copy anybody's code.
- **Code MUST use brackets `{ }` around the body of every control statement**, in Solidity and TypeScript: `if`, `else`, `for`, `while` and `do`. This also applies to one-line bodies and to tests. The body goes on its own line. `else if` may follow `else` directly. `test/rules.test.ts` checks this and the folder rules below.
- Everything that runs on the local computer is in `local`. Keep the folder rules inside it: `server` and `tools` may use `libs`, but never each other. `libs` uses neither. Only `demo` and `test` may use everything. Code used only by the notifier stays in `server`.
- Every file in `local` starts with a header comment that explains what it is for. If the file is started by a command, the comment also says how to run it and what it needs.
- Format code for reading: lines of at most 100 characters where possible, and long lists of fields or parameters with one item per line.
- Use only libraries whose licences allow commercial use, and list them in `claude/sbom.md`. Keep the original licence text in the root `legal` folder, never in documentation, for libraries that become part of the contract or are passed on with the project. Today that is only OpenZeppelin. Run `npm run sbom` after changing a library.
- Check that `LICENSE` still suits code executed on a blockchain when the project's purpose changes. It was reviewed for demo use and left unchanged.
- Keep `README.md` written for business readers.
- Put all other documentation in the `claude` folder, and record every detail agreed in communication in `claude/decisions.md`.
- When a rule changes, update the contract, tests, `README.md`, the `claude` folder and this file together.

## Commands

| Command | Purpose |
|---|---|
| `npm ci` | Install the exact tested versions |
| `npm test` | Build and run all tests |
| `npm run typecheck` | Build and check types |
| `npm run demo` | Play four example orders |

Other commands are in `claude/operations.md`.

## Where things are

| Path | Content |
|---|---|
| `contracts/SupplierEscrow.sol` | The escrow contract |
| `contracts/test/` | Test coins, never for real use |
| `local/server/` | Demo of the notifications: `index.ts` starts it. Runs locally, named for its role in a real service |
| `local/tools/` | Commands run by hand: deploy, create order, invoice numbers, update the SBOM |
| `local/demo/` | Four example orders, fully simulated |
| `local/libs/` | Code shared by the other `local` folders, never started directly |
| `test/` | Tests, arranged like `contracts` and `local` |
| `legal/` | Original licence text of OpenZeppelin, the only one required |
| `claude/` | Decisions, sequence of operations, how it works, why stablecoins, specification, invoice numbers, notifications, operations, security, legal notes, Software Bill of Materials |
