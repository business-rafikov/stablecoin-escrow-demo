# Task: Implement escrow contract for supplier payments in stablecoins that will execute exactly in Blockchain.

# What runs on the blockchain

- Order: the contract stores the buyer, supplier, arbiter, amount and deadlines.
- Lock: the buyer deposits stablecoins.
- Delivery: the supplier marks it as delivered and records a hash of the invoice.
- Release: the buyer approves, or the review period ends without a dispute, and the supplier can withdraw the money.
- Dispute: the arbiter splits the amount between them, but can't send it anywhere else.
- Refund: if nothing is delivered by the deadline, the buyer takes the money back.
- The contract also refuses to pay the same supplier and invoice number twice.

# Implementation details

- Do not copy anybody's code; write all by yourself.
- All used libraries should allow commercial usage of the code.
- Propose implementation plan before starting.
- Put all relevant documentation in "/claude" folder.
- Check LICENSE for applicability to Blockchain-executed code.
- Implement README file targeted at business readers.
- Place all details agreed in communication into the documentation.
