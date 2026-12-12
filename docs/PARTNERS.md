# Partners and integrations

Bellwar is entered in the **Meme and Community Economies** track of
[Base Stocks Maxxing Season](https://www.base.org/stocksmaxxing). This page lists every launchpad partner in that
track, what each one offers, and exactly how Bellwar connects to it, with links to the code.

Status labels used below:

- **Built**: code is in this repo, tested, and the links point at it.
- **Planned**: the design is set and tracked in an open issue, but no code is merged yet.

## How a launchpad plugs into Bellwar

Every launchpad sits behind one small interface, [`IArena`](../contracts/src/interfaces/IArena.sol). When a war
closes, `WarRoom.settle` asks [`LaunchRouter`](../contracts/src/LaunchRouter.sol) for the war's Arena and calls
`IArena.launch` with the winning meme and the winners' USDC. The Arena launches the coin and sends the coins back
to `WarRoom`, which pays every winning backer pro rata. Adding a launchpad means writing one adapter and calling
`LaunchRouter.addArena`; the game, the app and the agent do not change.

```mermaid
flowchart LR
  W[WarRoom.settle] --> R[LaunchRouter]
  R --> C[ClankerArena: built]
  R --> M[MockArena: testnet]
  R -.-> O[o1 Exchange: planned]
  R -.-> S[Sento: planned]
  R -.-> B[BaseStonk: planned]
  R -.-> X[Stonks Exchange: planned]
  R -.-> F[Feel.cash: planned]
  R -.-> H[Hydropump: planned]
  R -.-> K[Bankr: planned]
```

## The partners

| Launchpad | What they offer in this track | How Bellwar integrates | Status |
|---|---|---|---|
| [Clanker](https://www.clanker.world/) | $2,000; curated launch help, amplification, intros | [`ClankerArena.sol`](../contracts/src/arenas/ClankerArena.sol) launches the winning meme on Clanker v5 (factory [`0x572e…09A0`](https://basescan.org/address/0x572e88D3cD7f23E4241EB6ceDD96667271bF09A0)), paired with the war's stock, and makes the first buy with the winners' USDC in the same transaction. The meme creator receives the coin's creator fees. | **Built** |
| [o1 Exchange](https://launch.o1.exchange/) | $10,000; KOL reach East and West, featured on o1 Alpha, listing and investor intros | An o1 adapter behind `IArena` so winners launch on o1 and get o1 Alpha distribution. ([#17](https://github.com/LSUDOKO/bellwar/issues/17)) | Planned |
| [Sento](https://sento.fun/) | $3,000; KOL and trader access, custom tokenomics, stock-based staking or a 20% creator fee share | A Sento adapter through Sento's partner API; the winning meme's creator gets the creator fee share. ([#18](https://github.com/LSUDOKO/bellwar/issues/18)) | Planned |
| [BaseStonk](https://basestonk.io/) | No listing fee, creator fee sharing, launch advisory, free agent and API access | A "dividend" Arena: the winning coin pays its holders in the underlying tokenized stock. ([#19](https://github.com/LSUDOKO/bellwar/issues/19)) | Planned |
| [Stonks Exchange](https://www.thestonks.exchange/) | $25,000; narrative incubation, trader group distribution, go-to-market intros | A "FOMO" Arena that airdrops to the war's top backers at launch. ([#20](https://github.com/LSUDOKO/bellwar/issues/20)) | Planned |
| [Feel.cash](https://feel.cash/launchpad?chain=base) | $10,000; custom launch support, concept and lore, KOL and trader access | A Feel.cash adapter; the war's memes and captions become the coin's launch lore. ([#23](https://github.com/LSUDOKO/bellwar/issues/23)) | Planned |
| [Hydropump by Hydrex](https://www.hydrex.fi/hydropump) | 75% creator share of trading fees, marketing and distribution | A Hydropump adapter that routes the 75% creator share to the meme's creator. ([#24](https://github.com/LSUDOKO/bellwar/issues/24)) | Planned |
| [Bankr](https://bankr.bot/) | $1,000; 1:1 mentorship, customer intros, tokenomics and launch support | Open wars and back memes from Bankr, and launch winners through Bankr. ([#25](https://github.com/LSUDOKO/bellwar/issues/25)) | Planned |

Partner programs are run under each partner's own terms. Prize amounts above are copied from the
[Base quest page](https://www.base.org/stocksmaxxing) and may change there.

## Clanker integration in detail

What happens when a war settles on Base mainnet:

1. `WarRoom` sends the winning backers' USDC to `ClankerArena`.
2. `ClankerArena` deploys the meme coin through the Clanker v5 factory. For ANTc, NVDAc, AAPLc and TSLAc the coin
   is **paired with the tokenized stock itself**: the USDC is swapped into the stock on an Aerodrome Slipstream
   pool, and the stock buys the first coins. COINc has no deep pool, so it pairs with USDC, as does any launch
   bigger than the per-route cap.
3. The coins go back to `WarRoom`, and each winning backer claims their share.
4. The meme's creator is set as the coin's fee recipient on Clanker.

Routes set in [`Deploy.s.sol`](../contracts/script/Deploy.s.sol):

| Stock | Pairing | Aerodrome pool | Cap per launch |
|---|---|---|---|
| ANTc | Stock-paired | [`0x599C…ED15`](https://basescan.org/address/0x599C4225FE90214795a0be228D20d7680f8CED15) | 50,000 USDC |
| NVDAc | Stock-paired | [`0xF668…C8EC`](https://basescan.org/address/0xF668e21993f0ACd7ab00BB1cFbAeD0df28A3C8EC) | 50,000 USDC |
| AAPLc | Stock-paired | [`0xF5FC…6BA6`](https://basescan.org/address/0xF5FCB9CDAFcE67d50AfEf298F88E709d2B946BA6) | 15,000 USDC |
| TSLAc | Stock-paired | [`0x7A33…F920`](https://basescan.org/address/0x7A33000372f3F028f074182CCb9d16cBEEfBF920) | 15,000 USDC |
| COINc | USDC-paired | none | n/a |

How it is checked:

- [`contracts/test/fork/ClankerArena.fork.t.sol`](../contracts/test/fork/ClankerArena.fork.t.sol) runs real launches
  against live Clanker and Aerodrome on a Base mainnet fork.
- [`agent/scripts/simulate-clanker.ts`](../agent/scripts/simulate-clanker.ts) and
  [`agent/scripts/simulate-war.ts`](../agent/scripts/simulate-war.ts) simulate a stock-paired launch and a full war
  against current mainnet state with `eth_simulateV1`, without sending anything.
- The security review of the adapter is in [SECURITY.md](../SECURITY.md).

The live testnet uses `MockArena` instead, because Clanker and the tokenized stocks exist only on Base mainnet.

## Coinbase tokenized stocks

Bellwar uses two Coinbase sources, both read from Base mainnet:

- The [Tokenized Stocks API](https://api.coinbase.com/v1/tokenized-stocks) for the token list (498 stocks when
  this was written; the agent reads every page), and its
  [`/nav-feeds`](https://api.coinbase.com/v1/tokenized-stocks/nav-feeds) endpoint for each stock's Chainlink feed.
- Each stock's **Chainlink NAV feed**. The Bellringer compares the latest round to the one before it, and a move
  bigger than the threshold (4% by default) rings the bell. See
  [`agent/src/stocks.ts`](../agent/src/stocks.ts) and [`agent/src/bells.ts`](../agent/src/bells.ts).

### The twelve stocks Bellwar plays

| Stock | Company | Base mainnet token | Chainlink NAV feed | Base Sepolia test token |
|---|---|---|---|---|
| NVDAc | NVIDIA | [`0xb200…108C`](https://basescan.org/token/0xb20000000000000000000078ee7ce2fE4908108C) | [`0x0468…8513`](https://basescan.org/address/0x04689a41629776563E6822F76f2e57D148d28513) | [`0xb492…B307`](https://sepolia.basescan.org/address/0xb492f39D3Ced8Ff30Dbf30bA2363eaE23178B307) |
| AAPLc | Apple | [`0xb200…d1fb`](https://basescan.org/token/0xb200000000000000000000C2e324d24d7eEcd1fb) | [`0x787f…F988`](https://basescan.org/address/0x787f13dEa48Db0897CbCDD985de77809D837F988) | [`0xE7d7…eFf3`](https://sepolia.basescan.org/address/0xE7d7c3A2271e0F1001872C2060293d00Be15eFf3) |
| METAc | Meta | [`0xb200…707C`](https://basescan.org/token/0xb2000000000000000000008bC8786B856E61707C) | [`0x6526…b27D`](https://basescan.org/address/0x6526aE6797A76123638b863AeE4dD27Ba4E4b27D) | [`0xc5f5…C0E7`](https://sepolia.basescan.org/address/0xc5f576Aa12B9c5E51446D3bb8dA794F4E3E7C0E7) |
| GOOGLc | Alphabet | [`0xb200…58B7`](https://basescan.org/token/0xb2000000000000000000002D0BA3164cc74f58B7) | [`0x5bF4…34F2`](https://basescan.org/address/0x5bF49E0ffA937CE2FfF033c739aD7C634c4D34F2) | [`0x518d…15A5`](https://sepolia.basescan.org/address/0x518d516A6b8478B56878b11BD5b8f18a57f315A5) |
| AMZNc | Amazon | [`0xb200…C2E8`](https://basescan.org/token/0xb200000000000000000000d9192b6B456483C2E8) | [`0x06A8…B295`](https://basescan.org/address/0x06A8E4b3aBB3B7543d8396FB2B763d22820cB295) | [`0x2888…F331`](https://sepolia.basescan.org/address/0x2888183ED1dF18C0A954C88e927a51B46bE5F331) |
| TSLAc | Tesla | [`0xb200…0cD0`](https://basescan.org/token/0xb2000000000000000000001e800a7f5189430cD0) | [`0xFaf8…DCb4`](https://basescan.org/address/0xFaf869185383a24F8cb00e27BdA6b63B9905DCb4) | [`0x3aDd…Ec69`](https://sepolia.basescan.org/address/0x3aDdA34b83695540a7b71856A6B8029c81a1Ec69) |
| MSFTc | Microsoft | [`0xB200…872B`](https://basescan.org/token/0xB200000000000000000000Ab99cFa739E253872B) | [`0xeB10…b18c`](https://basescan.org/address/0xeB10A6c9aa7E537aEd766C08c35Dae35B321b18c) | [`0xF849…c27a`](https://sepolia.basescan.org/address/0xF849dfC36dcF4d78B3bdA17543682Ec5576Ac27a) |
| SPCXc | SpaceX | [`0xb200…CBd5`](https://basescan.org/token/0xb2000000000000000000007b9fcbd005511aCBd5) | [`0x6A63…Fa68`](https://basescan.org/address/0x6A634B235903C4ad6376892180d6fF8612e3Fa68) | [`0x14B5…d811`](https://sepolia.basescan.org/address/0x14B524F032443bA73eDdAa75c96135EB155Dd811) |
| SNDKc | Sandisk | [`0xb200…10c5`](https://basescan.org/token/0xb200000000000000000000397293Cb8cda9a10c5) | [`0x388b…a2eA`](https://basescan.org/address/0x388b0dC46C0Fb05A74BeE0994fa5b02c6Fcca2eA) | [`0xa1d5…B659`](https://sepolia.basescan.org/address/0xa1d5CC8D2AC4e2a8720a63a77A0cAAcA01d6B659) |
| MSTRc | Strategy | [`0xb200…883d`](https://basescan.org/token/0xb2000000000000000000004884b426556b92883d) | [`0xB3cE…202a`](https://basescan.org/address/0xB3cE282CD188b35DA0E38D8Bc7d58e33173D202a) | [`0xe62b…F76e`](https://sepolia.basescan.org/address/0xe62b15efeC8f35e8dd2c6E9AD87845c06D4fF76e) |
| COINc | Coinbase | [`0xb200…ecfb`](https://basescan.org/token/0xb200000000000000000000c85a31389D71F3ecfb) | [`0x408e…8aa7`](https://basescan.org/address/0x408e44f504A7371a345F03a73dDC96A4b48e8aa7) | [`0x68AB…6B46`](https://sepolia.basescan.org/address/0x68ABb29989D7AeDDa2A558A67aB0166B46626B46) |
| ANTc | Anthropic | [`0xb200…Ba28`](https://basescan.org/token/0xb20000000000000000000016e38FD364d271Ba28) | [`0xeEDc…60dA`](https://basescan.org/address/0xeEDc7412E991a3F2BD693eb2aC7fB0F27d4660dA) | [`0x00a7…ebF0`](https://sepolia.basescan.org/address/0x00a7cE13A16ec97A9427C6dc3f3324B3d431ebF0) |

The test tokens on Base Sepolia are [`MockStockToken`](../contracts/src/mocks/MockStockToken.sol) contracts with the
same 8 decimals, `uiMultiplier` and Chainlink-style `latestRoundData` as the real ones, so the app and agent code
paths are the same on both networks. Each one starts at the real stock's Chainlink price. Add more with
[`agent/scripts/deploy-stocks.ts`](../agent/scripts/deploy-stocks.ts), which deploys from the agent wallet (with the
Builder Code) and records the address in [`deployments/base-sepolia.json`](../deployments/base-sepolia.json).

### Every stock with a NAV feed (the bells the agent can ring)

The Bellringer watches all of these. A war on a stock without a launch route above still runs; its winner pairs
with USDC.

| Stock | Company | Token | NAV feed |
|---|---|---|---|
| AAPLc | Apple Inc. | [`0xb200…d1fb`](https://basescan.org/token/0xb200000000000000000000C2e324d24d7eEcd1fb) | [`0x787f…F988`](https://basescan.org/address/0x787f13dEa48Db0897CbCDD985de77809D837F988) |
| AMZNc | Amazon.com Inc. | [`0xb200…C2E8`](https://basescan.org/token/0xb200000000000000000000d9192b6B456483C2E8) | [`0x06A8…F295`](https://basescan.org/address/0x06A8E4b3aBB3B7543d8396FB2B763d22820cB295) |
| ANTc | Anthropic, PBC | [`0xb200…Ba28`](https://basescan.org/token/0xb20000000000000000000016e38FD364d271Ba28) | [`0xeEDc…60dA`](https://basescan.org/address/0xeEDc7412E991a3F2BD693eb2aC7fB0F27d4660dA) |
| CRCLc | Circle Internet Group Inc. | [`0xB200…2e4D`](https://basescan.org/token/0xB20000000000000000000019f6E7C675b73C2e4D) | [`0x0231…1f33`](https://basescan.org/address/0x0231cF2635D1E17bB5c2462cc7504Ba1fBd61f33) |
| GOOGLc | Alphabet Inc. | [`0xb200…58B7`](https://basescan.org/token/0xb2000000000000000000002D0BA3164cc74f58B7) | [`0x5bF4…34F2`](https://basescan.org/address/0x5bF49E0ffA937CE2FfF033c739aD7C634c4D34F2) |
| INTCc | Intel Corporation | [`0xB200…dFBc`](https://basescan.org/token/0xB2000000000000000000004AFF16039bA04bdFBc) | [`0xAB65…EECB`](https://basescan.org/address/0xAB657C39bac0D5886250D70849e2E3E008F2EECB) |
| METAc | Meta Platforms Inc. | [`0xb200…707C`](https://basescan.org/token/0xb2000000000000000000008bC8786B856E61707C) | [`0x6526…b27D`](https://basescan.org/address/0x6526aE6797A76123638b863AeE4dD27Ba4E4b27D) |
| MSFTc | Microsoft Corporation | [`0xB200…872B`](https://basescan.org/token/0xB200000000000000000000Ab99cFa739E253872B) | [`0xeB10…b18c`](https://basescan.org/address/0xeB10A6c9aa7E537aEd766C08c35Dae35B321b18c) |
| MSTRc | Strategy Inc. | [`0xb200…883d`](https://basescan.org/token/0xb2000000000000000000004884b426556b92883d) | [`0xB3cE…202a`](https://basescan.org/address/0xB3cE282CD188b35DA0E38D8Bc7d58e33173D202a) |
| NVDAc | NVIDIA Corporation | [`0xb200…108C`](https://basescan.org/token/0xb20000000000000000000078ee7ce2fE4908108C) | [`0x0468…8513`](https://basescan.org/address/0x04689a41629776563E6822F76f2e57D148d28513) |
| SNDKc | Sandisk Corporation | [`0xb200…10c5`](https://basescan.org/token/0xb200000000000000000000397293Cb8cda9a10c5) | [`0x388b…a2eA`](https://basescan.org/address/0x388b0dC46C0Fb05A74BeE0994fa5b02c6Fcca2eA) |
| SPCXc | Space Exploration Technologies Corp. | [`0xb200…CBd5`](https://basescan.org/token/0xb2000000000000000000007b9fcbd005511aCBd5) | [`0x6A63…Fa68`](https://basescan.org/address/0x6A634B235903C4ad6376892180d6fF8612e3Fa68) |
| TSLAc | Tesla Inc. | [`0xb200…cD0`](https://basescan.org/token/0xb2000000000000000000001e800a7f5189430cD0) | [`0xFaf8…DCb4`](https://basescan.org/address/0xFaf869185383a24F8cb00e27BdA6b63B9905DCb4) |

## Other Base building blocks used

| Building block | Where |
|---|---|
| [Builder Codes (ERC-8021)](https://docs.base.org/specifications/builder-codes/overview) | `bc_oke9n14n` on every app and agent transaction: [`app/src/lib/wagmi.ts`](../app/src/lib/wagmi.ts), [`app/src/hooks/useBellwarTx.ts`](../app/src/hooks/useBellwarTx.ts), [`agent/src/chain.ts`](../agent/src/chain.ts) |
| [Base Account](https://docs.base.org/base-account) | Passkey smart wallet with batched approve and back |
| CDP Paymaster | Sponsors gas for players on Base Sepolia |
| [Tokenized Stocks API](https://api.coinbase.com/v1/tokenized-stocks) | Stock list and NAV feeds for the agent |
