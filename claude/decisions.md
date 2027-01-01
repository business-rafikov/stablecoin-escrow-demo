# Agreed decisions

Agreed with the project owner on 1 January 2027.

| Topic | Decision | Reason |
|---|---|---|
| Purpose | Demo project for local use and testing, no real money | An independent audit would be needed first |
| Network | Ethereum-compatible, run on a local chain. A public test network may follow | Widest stablecoin support |
| Coin | One coin per contract, fixed at deployment. The demo uses a worthless 6-decimal coin | Same precision as USDC and USDT. See [why-stablecoin.md](why-stablecoin.md) |
| Control | No owner, fee, pause or upgrade | Nobody can redirect money. The price is that bugs can't be fixed after launch |
| Silent arbiter | 50/50 split after the arbitration period | A full refund would reward buyers for disputing everything |
| Invoice number use | Counted when the supplier marks delivery. Free again if the supplier is awarded nothing | If counted earlier, a stranger could block a supplier's numbers with fake orders |
| Silent buyer | Two reminders at least 7 days apart, the first at least 7 days after delivery. Payment 7 days after the second | The buyer gets at least 21 days. This replaces a separately chosen review period |
| Invoice number format | Readable prefix and year, then 16 random characters | Short numbers can be guessed from their fingerprints |
| Emails | Required for all three parties when our tool creates an order. Stored off the blockchain | See [notifications.md](notifications.md) |
| Email provider | Any SMTP provider, by configuration only | No code change when switching provider |
| Email recipients | Buyer, supplier and arbiter get every message, including reminders | Requested by the owner |
| Order number | The order tool waits for the configured confirmations before storing emails | On a public network, a replaced block could otherwise attach emails to the wrong order |
| Deposit email | All three parties get the contract address and the order's terms when the deposit is locked | The supplier and arbiter need both the address and the order number, and shouldn't hear of them only from the buyer |
| Launching the contract | Once per coin and network. Recommended for real use: a known organisation launches it and publishes the address and readable code, an auditor reviews it, and the arbiter confirms the address | Launching gives no rights, but a look-alike contract could steal money. The arbiter alone is not enough, since their power is limited on purpose |
| Checking interval | New events every 60 seconds, due reminders hourly, and only for orders that wait for the buyer | Deadlines are measured in days, and network providers limit or charge for requests |
| Coin freeze | The notifier warns all parties of affected open orders | The contract itself is not told about a freeze |
| `LICENSE` | Unchanged | Suitable for a demo, see [legal-notes.md](legal-notes.md) |
| Third-party licences | All listed in a Software Bill of Materials. Only the OpenZeppelin text is kept, in the `legal` folder and never in documentation | Only its code becomes part of the contract. The other libraries are not passed on with the project |
| Code style | Brackets around the body of every control statement, in all code | Requested by the owner. A line added later can't slip outside the condition unnoticed |
| Folders | `local` contains `server`, `tools`, `demo` and `libs`, which replace `scripts` and `src` | Shows that everything except the contract runs on the local computer. `server` is only a demo of the notifications, named for clarity |
| Contacts API and website | Not built. Everything runs on one computer | Needed only for real use |
| Git | All work is committed directly to `main` | Requested by the owner |
| Testing on GitHub | Approved and set up: build, all tests, demo and a vulnerability check on every commit to `main`. Commits in quick succession are each tested | Confirms that the stored version works on a clean computer. A failure warns but doesn't block, because commits go straight to `main` |

## Limits added during implementation

Proposed during implementation. The owner confirmed the two time limits on 1 January 2027. They protect against typing errors, such as a deadline decades away that would lock the money until then.

- The delivery deadline is at most 365 days ahead.
- The arbitration period is between 7 and 90 days.
- If a 50/50 split leaves one odd smallest unit, the buyer gets it.

## Out of scope

Web interface, milestone payments, conversion to ordinary currency.
