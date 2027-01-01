# Why stablecoins

The escrow is made for stablecoins, but it doesn't check that a coin is one. Technically, it works with most coins that follow the common ERC-20 standard on Ethereum-compatible networks. Whoever launches the contract chooses the coin.

## What a stablecoin is

A stablecoin is a coin whose value should stay equal to ordinary money, usually one US dollar or one euro. A company typically issues it and promises to exchange it back. Examples are USDC, USDT and EURC.

## Why they suit an escrow

Money can stay locked for weeks or months, and in extreme cases for more than a year. Its value should not change much in that time.

| Deposit worth 10,000 dollars | If the coin's price falls by 30% | If it rises by 30% |
|---|---|---|
| Stablecoin | Not expected, as the value should stay at about 10,000 | Not expected |
| Coin with a changing price | The supplier receives 7,000 for goods worth 10,000 | The buyer pays 13,000 for them |

The contract only counts coins. It doesn't know their price and can't correct a loss.

## Which money works

| Type of money | Works? | Why |
|---|---|---|
| Stablecoins such as USDC, USDT or EURC | By design, yes | The intended use. Tested only with our own demo coins, not with real ones |
| Other ordinary ERC-20 coins | Technically, yes | Handled the same way, but their price can change |
| Ether (ETH) itself | No | It isn't an ERC-20 coin. Its "wrapped" version, WETH, is one and would technically work |
| Coins that deduct a fee on transfer | No | The contract refuses a deposit that arrives short |
| Coins whose balances change by themselves | No, **don't use them** | The contract may not notice, and could hold less than it owes |
| Bitcoin, or coins on networks such as Solana | No | Different systems. Only an ERC-20 version on a compatible network could work |
| Bank money | No | A contract can only hold coins on its own blockchain |

## Risks that remain

- **Freezing:** the issuer can often freeze a wallet, the escrow or all transfers. The escrow's deadlines keep running. See [notifications.md](notifications.md#coin-freezes).
- **Losing the fixed value:** a stablecoin can fall below its intended value, for example if people doubt the issuer's reserves.
- **Changes by the issuer:** many issuers can change their coin's rules later. A coin that works today could, for example, introduce a transfer fee.
- **Legal rules:** they differ by country and coin. See [legal-notes.md](legal-notes.md).

The contract can't prevent any of these.

## Choosing the coin

Each launched contract works with **one coin, fixed at launch**. Another coin needs another launch. Before launching, check that:

1. the coin's address comes from the issuer's own website, because anyone can create a coin with the same name
2. it exists on the chosen network. The same coin has a different address on each network
3. it deducts no transfer fee, and balances don't change by themselves
4. buyer and supplier both accept it and can exchange it for ordinary money
5. a complete order works with it on a test network first
