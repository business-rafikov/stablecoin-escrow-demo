# Security notes

**Not independently audited. Don't use it with real money.**

## Protections

- **Fixed recipients:** money can only reach the order's buyer or supplier. No function accepts another recipient.
- **No administrator:** there is no privileged account to steal or misuse.
- **Separate withdrawals:** a frozen or broken wallet on one side can't block the other.
- **Re-entrancy:** records are updated before money moves, and a lock stops a coin from calling back in.
- **Exact deposits:** a deposit that arrives short is refused.
- **No overlapping deadlines:** at every moment either the earlier action or the later one is allowed, never both.
- **No dead ends:** whatever one party fails to do, another can move the order on after the deadline.

## Known limits

- Bugs can't be fixed after deployment. A new contract would be needed, and open orders would stay in the old one.
- A dishonest arbiter can give everything to either side. An arbiter working secretly with the buyer could take back payment for delivered goods.
- A look-alike contract with dishonest rules can be launched by anyone. Users must check the address, see "Who launches the contract" in the [README](../README.md).
- Anyone can create orders. Empty ones cost the notifier nothing, but a stranger who also deposits money causes a few requests and messages without contacts, which are kept and retried.
- The supplier can't cancel a funded order early. The buyer's money stays locked until the delivery deadline, even if both agree to stop.
- The contract can't judge whether goods were delivered.
- The buyer chooses the arbiter and terms. The supplier accepts them by delivering, so must check them first.
- **Coins sent to the contract as an ordinary transfer are lost.** Only `fund` links money to an order, and there is no administrator to return the rest.
- A permanently frozen wallet can't withdraw, and its share stays locked.
- Block times are set by the network and can be off by seconds, which doesn't matter for periods of days.
- Duplicate invoices: see [invoice-numbers.md](invoice-numbers.md). Notifications: see [notifications.md](notifications.md).

## Tests

66 tests passed on 1 January 2027. They run locally and, for every commit, on GitHub:

- **Contract (21):** every action, wrong callers, each deadline to the second, duplicates, frozen wallets, fee-deducting coins and a coin that calls back.
- **Random use (13):** 12 runs of 150 random actions each. Time often jumps to within seconds of a deadline. After every action, the escrow holds exactly what it owes, no invoice is paid twice, and outsiders and arbiters receive nothing. Together the runs reach every order state.
- **Shared code (10):** invoice numbers, contacts, private files, order creation, a changing order number, and the match between tools and contract.
- **Notifications (14):** email through a simulated mail server, messages, reminders, freezes, retries, restarts, number of network requests, missing contacts and a restarted blockchain.
- **Code rules (3):** brackets and which folders may use each other.
- **Software Bill of Materials (5):** versions, approved licences and the OpenZeppelin licence text.

To test the tests, 12 protections were removed or shifted one at a time. The contract tests detected all 12.

**Not tested:** a real email provider, a public network, and real stablecoins.
