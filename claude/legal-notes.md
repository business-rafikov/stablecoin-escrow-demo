# Legal notes

Points to settle with a lawyer before real use. This is not legal advice, and the rules of individual countries have not been researched. Third-party components are covered by the [Software Bill of Materials](sbom.md).

## This project's own licence

Reviewed on the basis that this is a demo. **`LICENSE` is suitable and left unchanged.**

- It lets reviewers build and run the demo on their own devices, and its section 5 leaves third-party licences intact.
- The owner can deploy their own code without needing a licence.
- It lists things this project doesn't contain, such as a dataset and translations. That is harmless.
- Contract files carry the marker `UNLICENSED`, the usual Solidity label for "no licence granted".

Before outside parties use the contract with real money, the licence should be revised:

- It allows review only. Buyers, suppliers and arbiters would have no clear right to use the contract.
- Network computers must copy and run a contract, and copies on a blockchain can't be deleted.
- It doesn't mention publishing the source for verification on a block explorer.

## Origin of the code

The contract, local code and tests were written for this project with the help of an AI system, and not knowingly copied from others. How far copyright protects such code differs between countries. This affects how well the owner could enforce `LICENSE`.

## Offering escrow to others

- **Financial licence:** holding or arranging payments for others is regulated in many countries, and so are services around stablecoins. That nobody controls the contract's money may matter, but doesn't settle the question.
- **Customer checks:** a provider may have to identify customers and check them against sanctions lists. The contract does neither.
- **Consumers:** the process is designed for companies. Sales to consumers can bring rights, such as withdrawal, that it doesn't support.

## Agreement between the parties

- The contract moves money, but doesn't replace a purchase agreement. Buyer and supplier should agree in writing on the goods, the meaning of "delivered", the arbiter, the two reminders and the 50/50 split.
- An arbiter's decision in the contract isn't automatically a binding arbitration award, and a court may decide differently. Money already paid out can't be recalled by the contract.
- The supplier's invoice, tax and record-keeping duties are not affected.

## Personal data

- Email addresses are personal data. The buyer enters those of other people, who should be informed.
- A wallet address can also be personal data when it can be linked to a person. Addresses, amounts and times on a public blockchain can't be deleted.
- An email provider processes the addresses on the operator's behalf, which usually needs an agreement.
- The sample addresses use the owner's domain. No real person's address is included.

## Names

USDC, USDT, Ethereum, Infura and other names belong to their owners. They are mentioned only to describe compatibility, and no connection with them exists.
