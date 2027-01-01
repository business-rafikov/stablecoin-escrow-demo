# Sequence of operations

Everything runs on one local computer. Steps marked **command** can be run by hand. The others are contract calls that only the demo (`local/demo/index.ts`) and the tests perform, because there is no command or screen for them.

## Overview

```mermaid
sequenceDiagram
    actor B as Buyer
    actor S as Supplier
    participant C as Escrow contract
    participant N as Notifier (server)
    actor A as Arbiter

    Note over C: 1. Launched once
    B->>C: 2. createOrder
    Note over B,N: 3. Emails saved in data/contacts.json
    B->>C: 4. approve (in the coin), then fund
    N-->>B: Email "deposit locked"
    N-->>S: Email "deposit locked"
    N-->>A: Email "deposit locked"
    S->>C: 5. markDelivered
    N-->>B: Email "supplier marked delivery", also to S and A
    B->>C: 6. approve
    S->>C: 7. withdraw
```

## Preparation

| # | Who | Operation | Code | Result |
|---|---|---|---|---|
| P1 | Anyone | `npm run node` (**command**) | Hardhat | A local blockchain with test wallets |
| P2 | Anyone | `npm run deploy:local` (**command**) | `local/tools/deploy.ts` | Coin and escrow launched. Prints `ESCROW_ADDRESS` and `START_BLOCK` |
| P3 | Anyone | Copy `.env.example` to `.env` and enter both values | | The order tool and notifier know the contract |
| P4 | Anyone | `npm run notifier` (**command**) | `local/server/index.ts` | The notifier starts watching |

The contract is launched once. All later orders use the same one.

### Step P2 in detail

1. Hardhat compiles `contracts/SupplierEscrow.sol`, together with the OpenZeppelin parts it imports, into machine instructions. They are saved in the `artifacts` folder.
2. `local/tools/deploy.ts` sends these instructions to the blockchain with the coin's address. The `.sol` text itself is not sent.

The contract contains nothing from the `local` folder. The dependency goes one way only: `local` uses the contract.

## Main sequence: the buyer approves

| # | Who | Operation | Code or contract call | Result |
|---|---|---|---|---|
| 1 | Buyer | `npm run order -- order.example.json` (**command**) | `local/tools/create-order.ts` → `local/libs/orders.ts` | See the details below |
| 2 | Buyer | Allow the escrow to take the amount | Coin: `approve(escrow, amount)` | No money moves yet |
| 3 | Buyer | Deposit | Escrow: `fund(orderId)`, which calls the coin's `transferFrom` | Money is in the escrow. Event `OrderFunded` |
| 4 | Notifier | Reads the event | `local/server/notifier.ts` → `local/server/mailer.ts` | Email "deposit locked" to all three |
| 5 | Supplier | `npm run invoice -- generate ACME` (**command**) | `local/tools/invoice.ts` → `local/libs/invoice.ts` | An invoice number |
| 6 | Supplier | `npm run invoice -- check NUMBER invoice.pdf` (**command**) | `local/tools/invoice.ts` | The number's fingerprint and the document's hash |
| 7 | Supplier | Delivers the goods, then marks delivery | Escrow: `markDelivered(orderId, invoiceKey, invoiceHash)` | Invoice number used. Event `DeliveryMarked` |
| 8 | Notifier | Reads the event | `local/server/notifier.ts` | Email "supplier marked delivery" to all three |
| 9 | Buyer | `npm run invoice -- check NUMBER invoice.pdf` (**command**) | `local/tools/invoice.ts` | Both codes compared with the email |
| 10 | Buyer | Approves | Escrow: `approve(orderId)` | Money reserved for the supplier. Event `PaymentReleased` |
| 11 | Supplier | Withdraws | Escrow: `withdraw(orderId)`, which calls the coin's `transfer` | Money is in the supplier's wallet. Event `Withdrawn` |

**Coins must never be sent to the escrow with an ordinary transfer.** Only steps 2 and 3 together link the money to an order. Coins sent directly are lost.

There are two different `approve` calls: in step 2 the **coin's**, a permission to take money, and in step 10 the **escrow's**, the acceptance of the delivery.

### Step 1 in detail

1. Read the order file, and check that all three emails are present. If not, stop.
2. Check that `data/contacts.json` can be written.
3. Call `createOrder(supplier, arbiter, amount, deliveryDeadline, arbitrationPeriod)` in the contract. The contract assigns the order number and emits `OrderCreated`.
4. Wait for the number of blocks set in `CONFIRMATIONS`, and read the order number again.
5. Save the emails under network, contract address and order number. They never go to the blockchain.

## Other outcomes

### The order is cancelled before the deposit

| # | Who | Contract call | Result |
|---|---|---|---|
| 1 | Buyer | `cancelOrder(orderId)` | Order closed. No money was involved |

### Nothing is delivered

| # | Who | Contract call | Result |
|---|---|---|---|
| 1 | Buyer, after the deadline | `refund(orderId)` | Money returned at once. Event `OrderRefunded` |

### The buyer doesn't answer

| # | Earliest day after delivery | Who | Contract call | Result |
|---|---|---|---|---|
| 1 | 7 | Notifier, or anyone | `recordReminder(orderId)` | Email "reminder 1 of 2" to all three |
| 2 | 14 | Notifier, or anyone | `recordReminder(orderId)` | Email "reminder 2 of 2" to all three |
| 3 | 21 | Anyone | `releaseAfterReview(orderId)` | Money reserved for the supplier |
| 4 | 21 | Supplier | `withdraw(orderId)` | Money is in the supplier's wallet |

The notifier records reminders only if `REMINDER_ACCOUNT` is set. The buyer can still approve or dispute until day 21.

### The buyer disputes

| # | Who | Contract call | Result |
|---|---|---|---|
| 1 | Buyer | `openDispute(orderId)` | Email "dispute opened" to all three |
| 2a | Arbiter, in time | `resolveDispute(orderId, supplierAmount)` | The supplier gets that amount, the buyer the rest |
| 2b | Anyone, after the arbitration period | `settleExpiredDispute(orderId)` | 50/50 split |
| 3 | Notifier | | Email "dispute settled" to all three |
| 4 | Buyer and supplier, each separately | `withdraw(orderId)` | Each receives their share |

### The issuer freezes the coin

| # | Who | Operation | Result |
|---|---|---|---|
| 1 | Coin issuer | Freezes a wallet, the escrow or all transfers | The coin emits an event |
| 2 | Notifier | Finds the affected open orders | Email "coin freeze" to all three parties of each |

## What the notifier does in each round

Every 60 seconds:

1. Read new events of the escrow and the coin since the last round.
2. Update its list of open orders, and create one message per recipient.
3. Save its progress in the `data` folder.
4. Once an hour, if `REMINDER_ACCOUNT` is set: record due reminders, then read the new events.
5. Look up each recipient in `data/contacts.json` and send the email, or print it if no provider is configured. Failed messages stay in the list for the next round.

## Seeing all of it at once

`npm run demo` performs the approval, refund, silent buyer and dispute sequences on a temporary blockchain, including a coin freeze. It moves the clock forward, so that weeks pass in seconds.
