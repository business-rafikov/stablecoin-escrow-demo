# Stablecoin escrow for supplier payments

Demo project: a smart contract that holds a buyer's stablecoins and pays the supplier by fixed rules, executed on a blockchain. No real money. All requirements below are implemented unless marked otherwise.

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
- **Ask for approval before setting up or running any testing on GitHub.** Not set up yet.
- Write all code yourself. Do not copy anybody's code.
- **Code MUST use brackets `{ }` around the body of every control statement**, in Solidity and TypeScript: `if`, `else`, `for`, `while` and `do`. This also applies to one-line bodies and to tests. The body goes on its own line. `else if` may follow `else` directly.
- Every file in `scripts` and `src` starts with a header comment that explains what it is for. In `scripts`, it also says how to run the file and what it needs.
- Format code for reading: lines of at most 100 characters where possible, and long lists of fields or parameters with one item per line.
- Use only libraries whose licences allow commercial use, and list them in `claude/licence-review.md`.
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
| `src/` | Invoice, order, contact, email and notifier code |
| `scripts/` | Commands: deploy, demo, order, invoice, notifier |
| `test/` | Tests |
| `claude/` | Decisions, how it works, specification, code guide, invoice numbers, notifications, operations, security, licence review |
