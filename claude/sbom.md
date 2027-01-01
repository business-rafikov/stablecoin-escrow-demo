# Software Bill of Materials

Every third-party component of this project, with its exact version and licence. Not legal advice.

**Result: all components allow commercial use.** Only OpenZeppelin Contracts becomes part of the contract on the blockchain. Everything else stays on the local computer.

| Field | Value |
|---|---|
| Product | stablecoin-escrow-demo 0.1.0 |
| Product licence | Proprietary, see [LICENSE](../LICENSE) |
| Source of versions | `package-lock.json` |
| Licence texts | [`legal`](../legal) folder |

## Direct components

| Component | Version | Supplier | Licence | Licence text | Used for |
|---|---|---|---|---|---|
| @openzeppelin/contracts | 5.6.1 | Zeppelin Group Ltd | MIT | [openzeppelin-contracts.txt](../legal/openzeppelin-contracts.txt) | **Part of the contract on the blockchain** |
| viem | 2.58.19 | weth, LLC | MIT | [viem.txt](../legal/viem.txt) | Local code: talks to the blockchain |
| nodemailer | 11.4.1 | Andris Reinman | MIT-0 | [nodemailer.txt](../legal/nodemailer.txt) | Local code: sends emails |
| hardhat | 3.25.0 | Nomic Foundation | MIT | [hardhat.txt](../legal/hardhat.txt) | Build, tests, local blockchain |
| @nomicfoundation/hardhat-network-helpers | 3.0.12 | Nomic Foundation | MIT | [hardhat-network-helpers.txt](../legal/hardhat-network-helpers.txt) | Build and tests |
| @nomicfoundation/hardhat-node-test-runner | 3.1.3 | Nomic Foundation | MIT | [hardhat-node-test-runner.txt](../legal/hardhat-node-test-runner.txt) | Build and tests |
| @nomicfoundation/hardhat-viem | 3.1.1 | Nomic Foundation | MIT | [hardhat-viem.txt](../legal/hardhat-viem.txt) | Build and tests |
| @nomicfoundation/hardhat-viem-assertions | 3.1.6 | Nomic Foundation | MIT | [hardhat-viem-assertions.txt](../legal/hardhat-viem-assertions.txt) | Build and tests |
| solc | 0.8.39 | Ethereum Foundation and contributors | MIT | [solc.txt](../legal/solc.txt) | Build: wrapper around the Solidity compiler |
| typescript | 7.1.2 | Microsoft | Apache-2.0 | [typescript.txt](../legal/typescript.txt) | Build: checks types |
| @types/node | 22.20.8 | Microsoft and contributors | MIT | [types-node.txt](../legal/types-node.txt) | Build: type descriptions |
| @types/nodemailer | 8.0.2 | Microsoft and contributors | MIT | [types-nodemailer.txt](../legal/types-nodemailer.txt) | Build: type descriptions |
| acorn | 8.19.2 | acorn contributors | MIT | [acorn.txt](../legal/acorn.txt) | Tests: checks the brackets rule |

The `solc` package contains the Solidity compiler itself, which has a different licence:

| Component | Version | Supplier | Licence | Licence text | Used for |
|---|---|---|---|---|---|
| Solidity compiler | 0.8.39 | Ethereum Foundation and contributors | GPL-3.0 | [solidity-compiler.txt](../legal/solidity-compiler.txt) | Build: compiles the contract |

The GPL generally doesn't extend to the contracts a compiler produces, and the compiler is not distributed with this project.

## Used outside this repository

These are not installed by or copied into the project, so their licence texts are not kept here.

| Component | Version | Licence | Used for |
|---|---|---|---|
| Node.js | 22.18 or newer | MIT and others | Runs the local code |
| actions/checkout | 7.0.1 | MIT | Testing on GitHub |
| actions/setup-node | 7.2.0 | MIT | Testing on GitHub |

## What the licences require

| Licence | Main duty |
|---|---|
| MIT, ISC | Keep the copyright and licence text with every copy of the software |
| MIT-0 | None |
| Apache-2.0 | Keep the licence and the supplier's notice ([typescript-notice.txt](../legal/typescript-notice.txt)), and mark changed files |
| GPL-3.0 | Applies when the compiler itself is passed on, which this project doesn't do |

- **The `legal` folder** holds the suppliers' original texts for all direct components. Keep it with every copy of this project.
- **For the contract on a blockchain,** publish `legal/openzeppelin-contracts.txt` together with the readable code.
- **Indirect components** carry their own licence texts in `node_modules` after installation. The project doesn't pass them on. If it ever does, for example as an installer, their texts must be included too.

The escrow, local code and tests were written for this project and not copied from others.

## This project's own licence

Reviewed on the basis that this is a demo. **`LICENSE` is suitable and left unchanged.**

- It lets reviewers build and run the demo on their own devices, and its section 5 leaves third-party licences intact.
- The owner can deploy their own code without needing a licence.
- It lists things this project doesn't contain, such as a dataset and translations. That is harmless.
- Contract files carry the marker `UNLICENSED`, the usual Solidity label for "no licence granted".

Before outside parties use the contract with real money, a lawyer should revise the licence:

- It allows review only. Buyers, suppliers and arbiters would have no clear right to use the contract.
- Network computers must copy and run a contract, and copies on a blockchain can't be deleted.
- It doesn't mention publishing the source for verification on a block explorer.

## Keeping this up to date

After changing a library:

1. Update the table of direct components and the file in `legal`.
2. Run `npm run sbom` to renew the list below.
3. Run `npm test`. It fails if a component or licence text is missing or outdated, or if a licence isn't on the approved list.

## Indirect components

Generated by `npm run sbom`. Do not edit this section by hand.

The direct components need these 141 further ones. They are used only on the local computer.

| Component | Version | Licence |
|---|---|---|
| @actions/core | 3.0.1 | MIT |
| @actions/exec | 3.0.0 | MIT |
| @actions/http-client | 4.0.1 | MIT |
| @actions/io | 3.0.2 | MIT |
| @adraffy/ens-normalize | 1.11.1 | MIT |
| @esbuild/aix-ppc64 | 0.28.2 | MIT |
| @esbuild/android-arm | 0.28.2 | MIT |
| @esbuild/android-arm64 | 0.28.2 | MIT |
| @esbuild/android-x64 | 0.28.2 | MIT |
| @esbuild/darwin-arm64 | 0.28.2 | MIT |
| @esbuild/darwin-x64 | 0.28.2 | MIT |
| @esbuild/freebsd-arm64 | 0.28.2 | MIT |
| @esbuild/freebsd-x64 | 0.28.2 | MIT |
| @esbuild/linux-arm | 0.28.2 | MIT |
| @esbuild/linux-arm64 | 0.28.2 | MIT |
| @esbuild/linux-ia32 | 0.28.2 | MIT |
| @esbuild/linux-loong64 | 0.28.2 | MIT |
| @esbuild/linux-mips64el | 0.28.2 | MIT |
| @esbuild/linux-ppc64 | 0.28.2 | MIT |
| @esbuild/linux-riscv64 | 0.28.2 | MIT |
| @esbuild/linux-s390x | 0.28.2 | MIT |
| @esbuild/linux-x64 | 0.28.2 | MIT |
| @esbuild/netbsd-arm64 | 0.28.2 | MIT |
| @esbuild/netbsd-x64 | 0.28.2 | MIT |
| @esbuild/openbsd-arm64 | 0.28.2 | MIT |
| @esbuild/openbsd-x64 | 0.28.2 | MIT |
| @esbuild/openharmony-arm64 | 0.28.2 | MIT |
| @esbuild/sunos-x64 | 0.28.2 | MIT |
| @esbuild/win32-arm64 | 0.28.2 | MIT |
| @esbuild/win32-ia32 | 0.28.2 | MIT |
| @esbuild/win32-x64 | 0.28.2 | MIT |
| @jest/diff-sequences | 30.5.0 | MIT |
| @jest/get-type | 30.5.0 | MIT |
| @jest/schemas | 30.5.0 | MIT |
| @noble/ciphers | 1.3.0 | MIT |
| @noble/ciphers | 2.2.0 | MIT |
| @noble/curves | 1.9.0 | MIT |
| @noble/curves | 1.9.1 | MIT |
| @noble/curves | 2.2.0 | MIT |
| @noble/hashes | 1.8.0 | MIT |
| @noble/hashes | 2.2.0 | MIT |
| @noble/post-quantum | 0.4.1 | MIT |
| @nomicfoundation/edr | 0.27.2 | MIT |
| @nomicfoundation/edr-darwin-arm64 | 0.27.2 | MIT |
| @nomicfoundation/edr-darwin-x64 | 0.27.2 | MIT |
| @nomicfoundation/edr-linux-arm64-gnu | 0.27.2 | MIT |
| @nomicfoundation/edr-linux-arm64-musl | 0.27.2 | MIT |
| @nomicfoundation/edr-linux-x64-gnu | 0.27.2 | MIT |
| @nomicfoundation/edr-linux-x64-musl | 0.27.2 | MIT |
| @nomicfoundation/edr-win32-x64-msvc | 0.27.2 | MIT |
| @nomicfoundation/hardhat-errors | 3.3.0 | MIT |
| @nomicfoundation/hardhat-node-test-reporter | 3.1.1 | MIT |
| @nomicfoundation/hardhat-utils | 5.4.0 | MIT |
| @nomicfoundation/hardhat-vendored | 3.0.4 | MIT |
| @nomicfoundation/hardhat-zod-utils | 3.0.9 | MIT |
| @nomicfoundation/solidity-analyzer | 0.1.2 | MIT |
| @nomicfoundation/solidity-analyzer-darwin-arm64 | 0.1.2 | MIT |
| @nomicfoundation/solidity-analyzer-darwin-x64 | 0.1.2 | MIT |
| @nomicfoundation/solidity-analyzer-linux-arm64-gnu | 0.1.2 | MIT |
| @nomicfoundation/solidity-analyzer-linux-arm64-musl | 0.1.2 | MIT |
| @nomicfoundation/solidity-analyzer-linux-x64-gnu | 0.1.2 | MIT |
| @nomicfoundation/solidity-analyzer-linux-x64-musl | 0.1.2 | MIT |
| @nomicfoundation/solidity-analyzer-win32-x64-msvc | 0.1.2 | MIT |
| @scure/base | 1.2.6 | MIT |
| @scure/base | 2.2.0 | MIT |
| @scure/bip32 | 1.7.0 | MIT |
| @scure/bip39 | 1.6.0 | MIT |
| @sentry/core | 9.47.2 | MIT |
| @sinclair/typebox | 0.34.52 | MIT |
| @streamparser/json | 0.0.26 | MIT |
| @streamparser/json-node | 0.0.26 | MIT |
| @typescript/typescript-aix-ppc64 | 7.1.2 | Apache-2.0 |
| @typescript/typescript-android-arm64 | 7.1.2 | Apache-2.0 |
| @typescript/typescript-darwin-arm64 | 7.1.2 | Apache-2.0 |
| @typescript/typescript-darwin-x64 | 7.1.2 | Apache-2.0 |
| @typescript/typescript-freebsd-arm64 | 7.1.2 | Apache-2.0 |
| @typescript/typescript-freebsd-x64 | 7.1.2 | Apache-2.0 |
| @typescript/typescript-linux-arm | 7.1.2 | Apache-2.0 |
| @typescript/typescript-linux-arm64 | 7.1.2 | Apache-2.0 |
| @typescript/typescript-linux-loong64 | 7.1.2 | Apache-2.0 |
| @typescript/typescript-linux-mips64el | 7.1.2 | Apache-2.0 |
| @typescript/typescript-linux-ppc64 | 7.1.2 | Apache-2.0 |
| @typescript/typescript-linux-riscv64 | 7.1.2 | Apache-2.0 |
| @typescript/typescript-linux-s390x | 7.1.2 | Apache-2.0 |
| @typescript/typescript-linux-x64 | 7.1.2 | Apache-2.0 |
| @typescript/typescript-netbsd-arm64 | 7.1.2 | Apache-2.0 |
| @typescript/typescript-netbsd-x64 | 7.1.2 | Apache-2.0 |
| @typescript/typescript-openbsd-arm64 | 7.1.2 | Apache-2.0 |
| @typescript/typescript-openbsd-x64 | 7.1.2 | Apache-2.0 |
| @typescript/typescript-sunos-x64 | 7.1.2 | Apache-2.0 |
| @typescript/typescript-win32-arm64 | 7.1.2 | Apache-2.0 |
| @typescript/typescript-win32-x64 | 7.1.2 | Apache-2.0 |
| abitype | 1.2.3 | MIT |
| adm-zip | 0.6.3 | MIT |
| ansi-colors | 4.1.3 | MIT |
| ansi-regex | 5.0.1 | MIT |
| ansi-styles | 4.3.0 | MIT |
| ansi-styles | 5.2.0 | MIT |
| chalk | 4.1.2 | MIT |
| chokidar | 5.0.0 | MIT |
| color-convert | 2.0.1 | MIT |
| color-name | 1.1.4 | MIT |
| command-exists | 1.2.10 | MIT |
| commander | 8.3.0 | MIT |
| enquirer | 2.4.1 | MIT |
| env-paths | 4.0.0 | MIT |
| esbuild | 0.28.2 | MIT |
| ethereum-cryptography | 3.2.0 | MIT |
| eventemitter3 | 5.0.1 | MIT |
| fast-equals | 6.4.4 | MIT |
| follow-redirects | 1.16.3 | MIT |
| fsevents | 2.3.3 | MIT |
| has-flag | 4.0.0 | MIT |
| is-safe-filename | 0.1.1 | MIT |
| isows | 1.0.7 | MIT |
| jest-diff | 30.5.2 | MIT |
| js-sha3 | 0.8.0 | MIT |
| json-stream-stringify | 3.1.8 | MIT |
| memorystream | 0.3.1 | MIT |
| micro-eth-signer | 0.19.0 | MIT |
| micro-packed | 0.9.0 | MIT |
| ox | 0.16.9 | MIT |
| p-map | 7.1.2 | MIT |
| pretty-format | 30.5.1 | MIT |
| react-is | 18.3.1 | MIT |
| react-is | 19.3.1 | MIT |
| readdirp | 5.1.1 | MIT |
| resolve.exports | 2.0.4 | MIT |
| rfdc | 1.4.1 | MIT |
| semver | 5.7.3 | ISC |
| semver | 7.8.6 | ISC |
| strip-ansi | 6.0.1 | MIT |
| supports-color | 7.2.0 | MIT |
| tmp | 0.2.7 | MIT |
| tsx | 4.23.18 | MIT |
| tunnel | 0.0.6 | MIT |
| undici | 6.29.2 | MIT |
| undici | 7.30.5 | MIT |
| undici-types | 6.21.0 | MIT |
| ws | 8.23.4 | MIT |
| zod | 4.6.7 | MIT |
