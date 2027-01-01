# Specification

Contract: [`SupplierEscrow.sol`](../contracts/SupplierEscrow.sol)

## States

```mermaid
stateDiagram-v2
    [*] --> Created: createOrder (buyer)
    Created --> Cancelled: cancelOrder (buyer)
    Created --> Funded: fund (buyer)
    Funded --> Refunded: refund (buyer)
    Funded --> Delivered: markDelivered (supplier)
    Delivered --> Released: approve (buyer)
    Delivered --> Released: releaseAfterReview (anyone)
    Delivered --> Disputed: openDispute (buyer)
    Disputed --> Resolved: resolveDispute (arbiter)
    Disputed --> Resolved: settleExpiredDispute (anyone)
```

After `Released` or `Resolved`, each party collects its share with `withdraw`. A refund is paid at once.

## Actions

| Action | Who | When |
|---|---|---|
| `createOrder` | Anyone, who becomes the buyer | Three different parties, amount above 0, valid periods |
| `cancelOrder` | Buyer | Before the deposit |
| `fund` | Buyer | Up to and including the delivery deadline |
| `markDelivered` | Supplier | Up to and including the delivery deadline |
| `refund` | Buyer | After the delivery deadline, if not delivered |
| `approve` | Buyer | Any time after delivery, if not disputed or released |
| `recordReminder` | Anyone | At least 7 days after delivery or the previous reminder. Two at most |
| `openDispute` | Buyer | After delivery, until the review ends |
| `releaseAfterReview` | Anyone | After the review ended |
| `resolveDispute` | Arbiter | Up to and including the end of the arbitration period |
| `settleExpiredDispute` | Anyone | After the arbitration period |
| `withdraw` | Buyer or supplier | When they have money due. It always goes to the caller |

"Anyone" is safe because these actions only apply the rules. They can't change who gets money or how much.

## End of the review

The review ends 7 days after the second reminder. Until both reminders are recorded it has no end: the buyer can still approve or dispute, and the supplier can't be paid without approval.

| Day | Earliest event |
|---|---|
| 0 | Delivery marked |
| 7 | Reminder 1 |
| 14 | Reminder 2 |
| 21 | Last moment to dispute. Release is possible right after it |

## What is stored publicly

Wallet addresses, amount, times, state, the invoice number's fingerprint and the invoice document's hash. Never the invoice itself, its number or an email address.

## Coin requirements

The coin must deliver exactly the amount sent. Deposits of coins that deduct a fee are refused. Coins whose balances change by themselves are not supported.
