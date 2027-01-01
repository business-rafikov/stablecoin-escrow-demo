# Stablecoin escrow for supplier payments

A buyer wants proof of delivery before paying. A supplier wants proof of funds before shipping. This project puts the money with a neutral program on a blockchain, which pays out only by the rules both sides agreed to.

**This is a demo for local use and testing.** It uses a worthless test coin. It has not been independently audited and must not hold real money.

## How an order works

1. **Order.** The buyer names the supplier, an arbiter, the amount and the deadlines.
2. **Lock.** The buyer deposits the full amount in stablecoins. The supplier can see that the money is there.
3. **Delivery.** The supplier marks the order as delivered and records a fingerprint of the invoice.
4. **Payment.** The buyer approves, and the supplier withdraws the money.

| If… | Then… |
|---|---|
| nothing is delivered by the deadline | the buyer takes the money back |
| the buyer doesn't answer | two reminders follow, and the supplier can be paid after at least 21 days |
| the buyer disputes the delivery | the arbiter splits the amount between buyer and supplier |
| the arbiter doesn't decide in time | the amount is split 50/50 |
| the supplier submits the same invoice number twice | the second one is refused |

## Time limits

The buyer sets two time limits for each order. The contract accepts them only within this range:

| Time limit | Allowed range | Why |
|---|---|---|
| Delivery deadline | At most 365 days after the order is created | The buyer can't take the deposit back before this deadline. A typing error, such as the year 2072 instead of 2027, could otherwise lock the money for decades. |
| Time for the arbiter to decide | 7 to 90 days after a dispute is opened | At least 7 days gives the arbiter a fair chance to look at the case. At most 90 days means neither side waits too long for the 50/50 split. |

The contract refuses an order outside these ranges, so no money is deposited. The ranges are the same for every order and can't be changed after launch. A delivery that takes longer than a year would need a new version of the contract.

## Who can do what

- **Buyer:** deposit, approve, dispute, and take a refund after a missed deadline.
- **Supplier:** mark delivery and withdraw money that was released.
- **Arbiter:** decide how to split a disputed amount. The arbiter can't send money to anyone else, including themselves.
- **Everyone else, including the publisher:** no access to the money. There is no administrator, no fee and no way to change the rules after launch.

## Reminders by email

A notifier program emails the buyer, supplier and arbiter about:

- a locked deposit, with the contract address and all terms of the order
- a delivery
- both reminders
- a dispute and its result
- a freeze by the coin's issuer that affects the order

You connect your own email provider by filling in five settings. Without them, messages are only shown on screen.

Email addresses are **never stored on the blockchain**, where they would be public forever. They stay in a private file on the computer that runs the notifier.

## Checks before shipping

Everyone in a deal needs the **contract address** and the **order number**. Neither is secret. Before shipping, the supplier should check that:

- the contract address matches the one published by a source they trust, not only the one the buyer sent
- the order is funded with the right amount and coin
- the supplier wallet is their own
- the arbiter and deadlines are acceptable

A dishonest person could send the address of a look-alike contract with different rules.

## Who launches the contract

The contract is launched **once** per coin and network. Every deal is then a new order inside it. Launching gives no special rights, so anyone could do it technically.

For real use, we recommend that:

1. One known organisation, such as the service's operator or an arbitration company, launches the contract. It publishes the address and the readable code.
2. An independent auditor confirms that the rules are safe.
3. The arbiter confirms the address to buyer and supplier.

This way, nobody depends on one person's word.

## Depositing money

The buyer confirms two requests in their wallet: first a permission for the contract to take the agreed amount, then the deposit for the order.

**Never send coins straight to the contract's address.** The contract couldn't tell which order they belong to, and nobody could return them. They would be lost.

## What to know before relying on it

- **"Delivered" is the supplier's claim.** A buyer who ignores the delivery notice and both reminders will pay. Check goods and invoice promptly.
- **The blockchain can't confirm that an email arrived.** If the notifier is switched off, reminders can still be recorded on the blockchain and the review time still runs out.
- **The arbiter must be trusted by both sides.** The supplier should check the arbiter before delivering.
- **Amounts and wallet addresses are public.** Invoices and email addresses are not.
- **The coin's issuer can freeze money.** The escrow can't prevent this, and its deadlines keep running.
- **The duplicate check has limits.** It compares invoice numbers for one supplier wallet in one escrow contract. It can't notice the same goods billed under a new number. Use the long, randomised numbers the invoice tool creates, such as `ACME-2027-7K9M-X2QT-4HWD-R8VB`.

## Before real use

This demo is not ready for real money. At least these steps would come first:

- an independent security audit of the contract
- legal advice: offering escrow to others may need a financial licence and customer checks, and the software licence allows review only
- a written agreement between buyer, supplier and arbiter
- a website connected to the users' wallets

See the [legal notes](claude/legal-notes.md) and [security notes](claude/security.md).

## See it run

With [Node.js](https://nodejs.org) 22.18 or newer, from a copy of this project:

```bash
npm ci
```

```bash
npm run demo
```

The demo plays four orders on a temporary blockchain inside your computer: an approval, a refused duplicate with a refund, a silent buyer, and a dispute with a frozen wallet.

## More detail

| Document | Content |
|---|---|
| [Decisions](claude/decisions.md) | What was agreed, and why |
| [Sequence of operations](claude/sequence.md) | Every step and call from launch to payment |
| [How it works in the real world](claude/how-it-works.md) | Blockchain basics: where things are, launching, addresses, who sees what |
| [Why stablecoins](claude/why-stablecoin.md) | Which coins work, which don't, and the risks |
| [Specification](claude/specification.md) | Exact rules, states and time limits |
| [Invoice numbers and duplicates](claude/invoice-numbers.md) | Standard form, and what the check can and can't catch |
| [Notifications and privacy](claude/notifications.md) | Email setup, and why emails stay off the blockchain |
| [Operating guide](claude/operations.md) | Commands for running, testing and deploying |
| [Security notes](claude/security.md) | Protections, known limits and test coverage |
| [Legal notes](claude/legal-notes.md) | What a lawyer should check before real use |
| [Software Bill of Materials](claude/sbom.md) | All third-party components, versions and licences |

## Licence

Proprietary, all rights reserved. The code may be read and run for review only. See [LICENSE](LICENSE). The contract includes code from OpenZeppelin under [its own licence](legal/openzeppelin-contracts.txt).
