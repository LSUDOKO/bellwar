# Partners and integrations

Bellwar is entered in the **Meme and Community Economies** track of
[Base Stocks Maxxing Season](https://www.base.org/stocksmaxxing). This page lists every launchpad partner in that
track, what each one offers, and exactly how Bellwar connects to it, with links to the code.

Status labels used below:

- **Built, fork-tested**: code is in this repo and runs against a Base mainnet fork in `forge test`.
- **Built, simulated on mainnet**: code is in this repo, and its simulation script deploys the adapter and runs a
  full launch with `eth_simulateV1` against current Base mainnet state, on the partner's real contracts. Nothing
  is sent. Base tokenized stocks are system contracts that Foundry forks cannot run, which is why these adapters are
  checked this way instead of with fork tests.
- **Live on Base Sepolia**: deployed and registered on the live `LaunchRouter`.

None of the partner launchpads below except Doppler (behind Feel.cash) has a Base Sepolia deployment, and the
tokenized stocks exist only on Base mainnet. So the live testnet app launches through `MockArena`, and the partner
adapters are proven against mainnet state.

## How a launchpad plugs into Bellwar

Every launchpad sits behind one small interface, [`IArena`](../contracts/src/interfaces/IArena.sol). When a war
closes, `WarRoom.settle` asks [`LaunchRouter`](../contracts/src/LaunchRouter.sol) for the war's Arena and calls
`IArena.launch` with the winning meme and the winners' USDC. The Arena launches the coin and sends the coins back
to `WarRoom`, which pays every winning backer pro rata. Adding a launchpad means writing one adapter and calling
`LaunchRouter.addArena`; the game, the app and the agent do not change.

```mermaid
flowchart LR
  W[WarRoom.settle] --> R[LaunchRouter]
  R --> M[MockArena: live on testnet]
  R --> C[ClankerArena]
  R --> O[O1Arena]
  R --> X[StonksArena]
  R --> F[DopplerArena: Feel.cash, live on testnet]
  R --> S[SentoArena]
  R --> K[BankrArena]
  R --> H[HydropumpArena]
  R --> B[BaseStonkArena]
```

## The partners

| Launchpad | What they offer in this track | How Bellwar integrates | Status |
|---|---|---|---|
| [Clanker](https://www.clanker.world/) | $2,000; curated launch help, amplification, intros | [`ClankerArena.sol`](../contracts/src/arenas/ClankerArena.sol) launches the winning meme on Clanker v5 (factory [`0x572e…09A0`](https://basescan.org/address/0x572e88D3cD7f23E4241EB6ceDD96667271bF09A0)), paired with the war's stock, and makes the first buy with the winners' USDC in the same transaction. The meme creator receives the coin's creator fees. | **Built, fork-tested** |
| [o1 Exchange](https://launch.o1.exchange/) | $10,000; KOL reach East and West, featured on o1 Alpha, listing and investor intros | [`O1Arena.sol`](../contracts/src/arenas/O1Arena.sol) launches through o1's RWA B20 launchpad with `createLaunchAndBuy`, paired with the stock, and hands the creator fee rights to the meme creator. ([#17](https://github.com/LSUDOKO/bellwar/issues/17)) | **Built, simulated on mainnet** |
| [Stonks Exchange](https://www.thestonks.exchange/) | $25,000; narrative incubation, trader group distribution, go-to-market intros | [`StonksArena.sol`](../contracts/src/arenas/StonksArena.sol), the FOMO Arena: the war's backers are the coin's first buyers, in the launch transaction, on a stock-quoted Stonks pool. ([#20](https://github.com/LSUDOKO/bellwar/issues/20)) | **Built, simulated on mainnet** |
| [Feel.cash](https://feel.cash/launchpad?chain=base) | $10,000; custom launch support, concept and lore, KOL and trader access | [`DopplerArena.sol`](../contracts/src/arenas/DopplerArena.sol) launches on the Doppler stack Feel.cash runs on, with Feel's modules, fee hook and integrator address; the meme's image and name are the coin's metadata. ([#23](https://github.com/LSUDOKO/bellwar/issues/23)) | **Live on Base Sepolia (arena 1), simulated on mainnet** |
| [Sento](https://sento.fun/) | $3,000; KOL and trader access, custom tokenomics, stock-based staking or a 20% creator fee share | [`SentoArena.sol`](../contracts/src/arenas/SentoArena.sol) creates the coin on Sento's launchpad with the meme creator as the creator-fee recipient, then buys on the bonding curve. ([#18](https://github.com/LSUDOKO/bellwar/issues/18)) | **Built, simulated on mainnet** |
| [Bankr](https://bankr.bot/) | $1,000; 1:1 mentorship, customer intros, tokenomics and launch support | [`BankrArena.sol`](../contracts/src/arenas/BankrArena.sol) launches the winner on Bankr's own launch factory with the first buy in the same transaction, and the meme creator as fee recipient. Bankr users can back wars from their Bankr wallet, through the Bankr agent or Wallet API. ([#25](https://github.com/LSUDOKO/bellwar/issues/25)) | **Built, simulated on mainnet** |
| [Hydropump by Hydrex](https://www.hydrex.fi/hydropump) | 75% creator share of trading fees, marketing and distribution | [`HydropumpArena.sol`](../contracts/src/arenas/HydropumpArena.sol) launches on Hydropump paired with the stock and sets the meme creator as `creatorRecipient`, so the 75% creator share goes to them. ([#24](https://github.com/LSUDOKO/bellwar/issues/24)) | **Built, simulated on mainnet** |
| [BaseStonk](https://basestonk.io/) | No listing fee, creator fee sharing, launch advisory, free agent and API access | [`BaseStonkArena.sol`](../contracts/src/arenas/BaseStonkArena.sol), the Dividend Arena: half of the coin's tax funds a holder-rewards tracker that pays holders in the war's stock. ([#19](https://github.com/LSUDOKO/bellwar/issues/19)) | **Built, simulated on mainnet** |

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

## Partner adapters: how each one works, with proof

Every adapter below was checked the same way. Its script in [`agent/scripts/`](../agent/scripts/) deploys the
adapter inside an `eth_simulateV1` call on Base mainnet, gives it the war's USDC through a state override, and calls
`launch` as `LaunchRouter` would. The script then reads back the coins that reached `WarRoom`, what was left in the
adapter (always 0 below), and the partner's own record of who receives creator fees. The figures are from runs on
12 December 2026 for a 400 USDC war, unless stated. They move a little with each block, because prices move.

Run any of them yourself (no keys, no transactions):

```bash
cd contracts && forge build
cd ../agent && node --import tsx scripts/simulate-<partner>.ts <ANTc|NVDAc|AAPLc|TSLAc|USDC>
```

Shared pieces:

- [`StockQuoteArena.sol`](../contracts/src/arenas/StockQuoteArena.sol) is the base for the stock-paired adapters. It
  swaps the winners' USDC into the war's tokenized stock on an Aerodrome Slipstream pool (with a TWAP guard against a
  moved price), or keeps USDC as the quote when there is no route or the war is bigger than the route's cap.
- `WarRoom.setArenaLaunchGas(arenaId, gas)` sets a gas floor per adapter. Settling reverts below it, so nobody can
  starve an expensive launch and force a refund. Hydropump, BaseStonk and Bankr need one; the others fit the default 7M.
- `WarRoom.usdcReturned(warId)`: when a launchpad cannot spend the whole pot (Sento's curve sells out, BaseStonk caps
  the first buy at 10% of supply), the adapter sends the rest back and the winning meme's backers claim it pro rata
  with their coins. Tested in `test_claim_returnsUnspentUsdcToWinners`.
- An adapter reverts with `ArenaNotReady` when it can launch later (out of ETH for a fee, stale price, no salt
  yet). `WarRoom` then keeps the war open instead of refunding.

### o1 Exchange: `O1Arena`

- Partner contract: `RWAB20LaunchpadFactory`
  [`0x1176…63dC`](https://basescan.org/address/0x1176122eb77AD6a2339322Cda7C4D7ea9BfA63dC), call
  `createLaunchAndBuy` (selector `0x901a3de8`). The coin is a B20 token whose address must end in `01`; a salt is
  mined against the B20 factory (the miner is in
  [`simulate-o1.ts`](../agent/scripts/simulate-o1.ts)) and registered with `O1Arena.registerSalt` before the war
  settles. Moving that miner into the Bellringer agent is not done yet.
- Creator fees: in the same transaction the arena calls `setCreatorFeeRecipient(coin, creator)` and
  `proposeCreatorRightsTransfer(coin, creator)`, so the meme creator receives the fees and can take over the coin's
  creator rights.
- Cost: o1's launch fee is 0.001 ETH, paid from ETH the arena holds.

| Pair | Launch gas | Coins to `WarRoom` | Creator fee recipient read back |
|---|---|---|---|
| ANTc | 2,001,028 | 87,323,458 | meme creator |
| USDC | 1,524,068 | 89,898,440 | meme creator |

NVDAc, AAPLc and TSLAc also pass (1.99M to 2.03M gas).

### Stonks Exchange: `StonksArena` (FOMO Arena)

- Partner contract: Stonks launcher [`0xD58a…2B4a`](https://basescan.org/address/0xD58a240995405941cdbA41cd35d7920F2B212B4a),
  call `launchWithMeta` (selector `0x4275dbe8`), quote = the war's stock (ANTc, NVDAc, AAPLc and TSLAc are enabled
  Stonks quotes) or USDC. Tier: tick spacing 80, 1% fee.
- FOMO: the war's backers are the first and only buyers in the launch transaction. 400 USDC buys about 9% of supply,
  5,000 USDC about 55%.
- Creator fees: `feeOwner = creator`.

| Pair | Launch gas | Coins to `WarRoom` |
|---|---|---|
| ANTc | 2,382,195 | 88,930,012 |
| NVDAc | 2,445,733 | 91,095,394 |
| USDC | 2,100,934 | 90,226,227 |

### Feel.cash: `DopplerArena`

Feel.cash launches its coins on [Doppler](https://docs.doppler.lol/). `DopplerArena` builds the same launch Feel
does (Feel's token factory, pool initializer, Rehype fee hook and integrator address, copied from Feel's
[CHOPS launch](https://basescan.org/tx/0xeefdda8eda4b6f1eff5458efa9f748d06662c6541aad7eb024b2e5d8b71bf4de)) and
calls Doppler's Bundler, which creates the coin and makes the first buy in one transaction.

- Partner contracts: Airlock [`0x660e…8D12`](https://basescan.org/address/0x660eAaEdEBc968f8f3694354FA8EC0b4c5Ba8D12),
  Bundler [`0xf455…357c`](https://basescan.org/address/0xf45588e8e0b1df9db9ae7e20ece5726ae931357c) (`bundle`,
  selector `0x6e5c0c8a`), Feel's Rehype hook
  [`0xe2ae…78b6`](https://basescan.org/address/0xe2aebc987592593b667ec29178d0a83929db78b6).
- Creator fees: the Rehype hook's fee recipient is the meme creator; the script reads it back. Feel's integrator
  address is recorded in the Airlock.
- Base Sepolia: Doppler runs there too (Airlock
  [`0x3411…1c6e`](https://sepolia.basescan.org/address/0x3411306ce66c9469bff1535ba955503c4bde1c6e), Bundler
  [`0xdddd…613a`](https://sepolia.basescan.org/address/0xdddddd67579b73fddff301db92fd4a01afd4613a)). The same adapter,
  configured with those modules, launches with Bellwar's test USDC (`--sepolia`). It is deployed there at
  [`0xc014…d00d`](https://sepolia.basescan.org/address/0xc014409132e701e2c364335e487120522b86d00d) with Doppler's
  testnet modules and the USDC template ([`deploy-feel-arena.ts`](../agent/scripts/deploy-feel-arena.ts)), and registered as **arena 1** on Bellwar's
  [`LaunchRouter`](https://sepolia.basescan.org/address/0x4fE01db4e5E41d9fE499323a77BA7bf2cCb8044b) in
  [`0x0e04…b285`](https://sepolia.basescan.org/tx/0x0e0431b5e84f39540eb9a6e2e58715f7d04ad9d50df6fca814ab00bd6348b285)
  (`arenas(1)` returns the adapter, active). Its source is verified on Sourcify. A war opened with `arenaId = 1` launches its winner on Doppler.
- Honest limit: a direct Doppler launch is not an *official* Feel.cash launch. It is not listed on feel.cash and
  Feel does not settle creator fees for it. Feel's own API only launches WETH pairs with no first buy, which cannot
  carry a war's pot.

| Network, pair | Launch gas | Coins to `WarRoom` | Fees to creator |
|---|---|---|---|
| Mainnet, USDC | 3,223,564 | 36,163,368 | yes |
| Mainnet, ANTc | 3,613,442 | 36,426,444 | yes |
| Base Sepolia, test USDC | 3,217,847 | 36,163,368 | yes |

### Sento: `SentoArena`

- Partner contract: Sento launchpad [`0x0b23…12d6e0`](https://basescan.org/address/0x0b23B93E451311C8E827d8F0e62DF4A19112d6e0),
  call `createToken` (selector `0xf88bd303`) with USDC as the quote and the meme creator as the only creator-fee
  recipient, then `buy(coin, WarRoom, usdc, …)`.
- Sento coins can only move to the launchpad until the bonding curve sells out (about 5,050 USDC). A smaller war
  would leave the winners' coins stuck, so `SentoArena` reverts with `NotGraduated` and every backer is refunded.
  A war that fills the curve graduates the coin to Uniswap v4 in the same transaction, and the USDC Sento returns
  goes to the winners through `usdcReturned`.
- Stock pairs need a price proof signed by Sento, so this adapter pairs with USDC.

| War size | Result |
|---|---|
| 400 USDC | reverts `NotGraduated`, backers refunded |
| 20,000 USDC | 2,036,706 gas, 800,000,000 coins (the whole curve) to `WarRoom`, coin transferable, 14,949 USDC returned to the winners |

Base Sepolia: Sento has a testnet launchpad (`0x4728…0AcC`), but it is paused (`ContractPaused`) today.

### Hydropump by Hydrex: `HydropumpArena`

- Partner contracts: HydropumpLauncher [`0x1a74…2745`](https://basescan.org/address/0x1a7460cfc2b44eb2ffb9879612e726bf6bf52745),
  call `launch` (selector `0x7eee80ab`) with the first buy inside it; HydropumpLocker
  [`0x9c11…0D43`](https://basescan.org/address/0x9C11834644C91A73AA959b01Bb7F1E148AF40D43) (`creatorFee` 7500,
  `protocolFee` 2500).
- Creator fees: `creatorRecipient = creator`. The script reads `locker.creatorRecipient(coin)` and it equals the meme
  creator, so the 75% share goes to them.
- Pairs: NVDAc, AAPLc, TSLAc and USDC are enabled on Hydropump; ANTc is not, so ANTc wars pair with USDC.
- Cost: 0.0005 ETH launch fee from the arena's ETH, and about 12M gas (pool plus five liquidity bands), so its arena
  gets `setArenaLaunchGas(id, 13_000_000)`.

| Pair | Launch gas | Coins to `WarRoom` | `creatorRecipient` = creator |
|---|---|---|---|
| NVDAc | 12,145,613 | 685,230,927 | yes |
| USDC | 11,822,703 | 684,957,493 | yes |

### BaseStonk: `BaseStonkArena` (Dividend Arena)

- Partner contract: AdvancedLauncherV7 [`0x4BC0…7AF7`](https://basescan.org/address/0x4BC0E8c2caaB145612956652A5668864FfcC7AF7),
  call `launch(params, payees)` (selector `0xdeb04576`).
- Dividends: the coin has a 3% buy and sell tax. Half of the tax budget funds BaseStonk's holder-rewards tracker,
  which pays holders in the pair token, so a coin paired with ANTc pays its holders in ANTc. When the coin pairs with
  USDC, the tracker's basket is set to the stock and renounced. The script reads the tracker's reward token back.
- Creator fees: the meme creator is the payee for the rest of the tax.
- Limits: BaseStonk caps the first buy at 10% of supply, and the opening market cap is at most 250,000 USD. A war
  above about 16,667 USDC spends only part of the pot and the rest goes back to the winners through
  `usdcReturned`. Launches cost 8M to 9.3M gas, so its arena gets `setArenaLaunchGas(id, 9_500_000)`.

| Pair | Launch gas | Coins to `WarRoom` | Holders paid in |
|---|---|---|---|
| ANTc | 7,910,799 | 62,655,970 | ANTc |
| NVDAc | 7,917,839 | 62,344,102 | NVDAc |
| USDC | 9,275,548 | 62,294,278 | USDC, basket = ANTc |

### Bankr: `BankrArena`, and backing wars from Bankr

Bankr retired its Clanker launcher; new launches go through its own onchain factory.

- Partner contracts: BankrLaunchFactory [`0x8cdE…792E`](https://basescan.org/address/0x8cdE4Edb9A51909eef93F102f5Ce1b950769792E),
  call `launch(LaunchParams)` (selector `0x3dea0225`, the same call as Bankr's own
  [CBAT launch](https://basescan.org/tx/0x49b95f9c44bda598df06b51c5a2eff3621632094902a0cedeaece450a7751e7b)), with
  the first buy (`devBuyAmountIn`) in the same transaction. Fees are recorded in Bankr's fee ledger
  [`0x7C83…D1F7`](https://basescan.org/address/0x7C836e937831Cd5931A1ACbB9117dF9714D7d1F7).
- Launchpad: Bankr's own pad needs a Bankr signature, so the arena launches on an open pad (no signer). Today that
  is pad 20; for production Bellwar registers its own open pad (`register`, 0.01 ETH bond) and points the arena at
  it with `setLaunchpad`. The arena checks at launch time that the factory and pad are not paused or gated.
- Quotes: USDC, or AAPLc (Bankr lists it with a Chainlink price, so no Bankr price signature is needed). Other stocks
  pair with USDC.
- Creator fees: the meme creator is the coin's fee recipient; the script reads the creator's share back from the fee
  ledger. On Bellwar's own pad the split is 90% creator, 10% Bellwar treasury.
- Gas: about 7.6M (USDC) to 8M (AAPLc), close to Bankr's own CBAT launch (8.26M), so its arena gets
  `setArenaLaunchGas(id, 9_500_000)`.

| Run | Quote | Launch gas | Coins to `WarRoom` |
|---|---|---|---|
| 400 USDC, pad 20 | USDC | 7,606,425 | 565,082,386 |
| 400 USDC, Bellwar's own pad (registered in the sim) | USDC | 7,561,972 | 565,082,386 |
| 400 USDC on an AAPLc war | AAPLc | 7,992,284 | 562,000,000 (about) |
| 10,000 USDC on an AAPLc war | AAPLc | 7,997,235 | 832,000,000 (about) |

**Backing a war from Bankr.** A Bankr wallet can back any Bellwar war, with no change on Bellwar's side, once the
user turns on "Enable arbitrary contract calls" in Bankr's security settings. Either ask the Bankr agent in plain
words (`POST /agent/prompt`, for example "approve 50 USDC to the WarRoom and call back(3, 1, 50000000) on Base"), or
send the exact calls through Bankr's Wallet API (`POST /wallet/submit`) or CLI (`bankr wallet submit tx`):
`USDC.approve(WarRoom, amount)` then `WarRoom.back(warId, memeIndex, amount)`. The same wallet claims the coins
after the war.

### What is not proven yet

- Only the Feel.cash adapter is deployed (Base Sepolia, arena 1). Mainnet deployment of the others waits for the
  owner's keys and multisig.
- The simulations prove the launch and who is set to receive fees. They do not simulate later trades, fee claims or
  dividend payouts.
- Partner contracts are upgradeable by their owners, so a partner can change behaviour after this was checked.
  Each adapter reverts with `ArenaNotReady` on the changes it can detect (fee raised, tier disabled, quote removed).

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
