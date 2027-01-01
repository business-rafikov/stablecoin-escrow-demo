# Notifications and privacy

## Division of work

A contract can't send email or act on its own. So the work is split:

- **The contract** refuses to pay a silent buyer's money until two reminders are recorded.
- **The notifier** records due reminders, if given a wallet for it, reads the blockchain's events and sends the emails.

| Event | Recipients |
|---|---|
| Deposit locked | Buyer, supplier, arbiter |
| Delivery marked | Buyer, supplier, arbiter |
| Reminder 1 and 2 | Buyer, supplier, arbiter |
| Dispute opened or settled | Buyer, supplier, arbiter |
| Coin freeze, pause, or its end | Buyer, supplier and arbiter of each affected open order |

Each recipient gets a separate email and doesn't see the other addresses.

The "deposit locked" email contains the contract address, order number, amount, coin address, deadlines and all three wallets. It asks the supplier to check them before shipping **against a trusted source**, because emails can be forged.

## How often it checks

- **New events:** every 60 seconds. Change this with `POLL_SECONDS` in `.env`. All deadlines are measured in days, so a faster check brings no benefit. Ethereum itself adds a block only about every 12 seconds.
- **Due reminders:** once an hour, or in the next round if recording one failed.

The notifier keeps its own list of orders that still hold money, built from the contract's events. It asks the network only about delivered orders that still wait for the buyer. Finished orders and orders without a deposit cost no requests, which matters because network providers limit or charge for them.

## Where to run it

**In this project, everything runs on one local computer.** The code is in `local/server` because a real service would run it on a server, but it is only a demo of the notifications. The order tool and the notifier share the file `data/contacts.json`, so start both from the same project folder.

A real service would need a computer that it controls, because a blockchain can't send emails or keep data private.

| Place | Suitable for |
|---|---|
| Own laptop | The demo. It stops when the laptop sleeps |
| Small cloud server | Real use |
| Own office server | Companies that already maintain one |

- **Outgoing connections only:** it contacts the blockchain and the email provider, and doesn't need to be reachable from the internet.
- **Protect and back up the computer:** it holds the contact list, the email password and the unsent messages.
- **Run one copy only.** Two copies would send every email twice.
- **If it stops,** the contract and money are not affected. It sends what it missed when it starts again.

**Not built yet:** automatic restart, an alert when it stops, and a wallet for recording reminders on a public network.

## Coin freezes

The notifier understands the freeze and pause events of USDC-style and USDT-style coins.

- **A party's wallet is frozen:** that party's open orders are affected. An order is open while the escrow holds money for it.
- **The escrow contract is frozen, or the coin is paused:** all open orders are affected.

It can only inform. It can't prevent or reverse a freeze, and the escrow's deadlines keep running.

## Email provider

Copy `.env.example` to `.env` and fill in five values from your provider: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` and `SMTP_FROM`.

- All five empty: messages are printed on screen.
- Only some filled in: the notifier refuses to start.
- The connection must be encrypted, except to a mailbox on the same computer.

`.env` is private and never committed.

## Why emails are not on the blockchain

- **Public:** anyone can read them. Marking a field "private" in a contract doesn't hide it.
- **Permanent:** they can't be corrected or deleted, which conflicts with privacy laws such as GDPR.
- **Fraud risk:** an email next to a wallet, an amount and a date is ideal for fake invoices.
- **Identity:** the email ties a wallet, and all its other activity, to a person or company.

Encryption doesn't solve this, because the data stays forever and one leaked key exposes all of it. A fingerprint doesn't either: nobody can send email to it, and it can often be guessed.

Instead, the order tool requires all three addresses and stores them in `data/contacts.json`. This file is private, never committed, and can be edited or deleted. Keep a backup of it in a safe place.

## Limits

- The blockchain shows that a reminder was **recorded**, not that an email **arrived**.
- Anyone can record a due reminder. If the notifier is switched off, the review time can run out without any email. Once it is back, it sends everything it missed.
- Failed emails are retried every round, also after a restart. After a crash at the wrong moment, one email may be sent twice.
- An order created directly in the contract, without our tool, has no contacts. The notifier says so and keeps the messages until contacts are added.
- The tool checks that an address looks valid, not that it belongs to the right person.
