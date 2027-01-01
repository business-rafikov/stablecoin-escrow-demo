# Code guide

Short explanations of code that raised questions.

## Brackets

Solidity and TypeScript allow an `if` with a one-line body to omit the brackets. This project always uses them, so that a line added later can't slip outside the condition. They don't change how the program behaves.

## `orderId = ++orderCount`

In `SupplierEscrow.sol`. It raises the stored number of orders by 1 and uses the result as the new order's number. It is short for:

```solidity
orderCount = orderCount + 1;
orderId = orderCount;
```

- **`++` stands in front,** so the increase comes first and numbering starts at 1. `orderCount++` would start at 0.
- **Starting at 1 matters.** In Solidity, a value that was never set reads as 0. The duplicate invoice check uses 0 for "not used by any order", so no real order may have that number.
- **Two orders can't get the same number,** because the network runs requests one after another.

Numbers on a shared network are explained in the [operating guide](operations.md#order-numbers-and-confirmations).

## `import type { Abi } from "viem"`

In `local/libs/abi.ts`.

- **viem** is the library our tools use to talk to the blockchain.
- **ABI** means Application Binary Interface. It is the contract's menu: its actions and events, and the details each one needs. viem uses it to translate requests and answers.
- **`type`** marks the import as needed only for checking the code. It is removed when the program runs.

The line `as const satisfies Abi` at the end of each list makes the type check report a malformed description. A separate test compares the escrow's description with the compiled contract.

## The invoice number pattern

In `local/libs/invoice.ts`. See [invoice numbers](invoice-numbers.md#the-pattern-in-the-code).
