# Licence review

Not legal advice. Reviewed on the basis that this is a demo project.

## This project's `LICENSE`

**Suitable for the demo, left unchanged.**

- It lets reviewers build and run the demo on their own devices.
- The owner can deploy their own code, for example to a test network, without needing a licence.
- It lists things this project doesn't contain, such as a dataset and translations. That is harmless.
- Section 5 leaves third-party licences intact.

Contract files carry the marker `UNLICENSED`, the usual Solidity label for "no licence granted". Each also refers to `LICENSE`.

### Before use by outside parties with real money

The licence should then be revised by a lawyer, because:

- It allows review only. Buyers, suppliers and arbiters would have no clear right to use the contract.
- Network computers must copy and run a contract, and copies on a blockchain can't be deleted.
- It doesn't mention publishing the source for verification on a block explorer.

## Third-party software

All of it allows commercial use.

| Software | Licence | Used for |
|---|---|---|
| OpenZeppelin Contracts 5.6.1 | MIT | Part of the contract on the blockchain |
| viem | MIT | Tools |
| Nodemailer | MIT-0 | Sending email |
| Hardhat 3 and its plugins | MIT | Building and testing |
| TypeScript | Apache-2.0 | Checking code |
| acorn | MIT | Checking the brackets rule |
| GitHub's `checkout` and `setup-node` actions | MIT | Testing on GitHub |
| Solidity compiler | GPL-3.0, in an MIT package | Building only |

The compiler's GPL generally doesn't extend to the contracts it compiles, and the compiler is not distributed with this project. All indirect dependencies declare MIT, MIT-0, ISC or Apache-2.0.

The escrow, tools and tests were written for this project and not copied from others.

## Required notice: OpenZeppelin Contracts

Keep this notice with any distributed copy of the contract.

> The MIT License (MIT)
>
> Copyright (c) 2016-2025 Zeppelin Group Ltd
>
> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
