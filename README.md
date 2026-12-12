<p align="center">
  <img src="app/public/art/logo.svg" alt="Bellwar" width="360">
</p>

<p align="center">
  <b>The market rings the bell. Memes go to war.</b><br>
  An AI agent turns big moves in Coinbase tokenized stocks into onchain meme battles on Base.
</p>

<p align="center">
  <a href="https://bellwar.adoranto737.workers.dev"><b>Live app</b></a> ·
  <a href="#onchain-proof">Onchain proof</a> ·
  <a href="#launchpad-partners-meme-and-community-economies-track">Partners</a> ·
  <a href="#tokenized-stocks-in-bellwar">Stocks</a> ·
  <a href="#contracts-on-base-sepolia">Contracts</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="docs/LAUNCH.md">Build in public</a>
</p>

<p align="center">
  <img src="https://github.com/LSUDOKO/bellwar/actions/workflows/ci.yml/badge.svg" alt="CI">
  <img src="https://img.shields.io/badge/network-Base%20Sepolia-0052FF" alt="Base Sepolia">
  <img src="https://img.shields.io/badge/Builder%20Code-bc__oke9n14n-6ce736" alt="Builder Code">
  <img src="https://img.shields.io/badge/track-Meme%20%26%20Community-8137b9" alt="Meme and Community track">
  <a href="https://github.com/LSUDOKO/bellwar/releases/latest"><img src="https://img.shields.io/github/v/release/LSUDOKO/bellwar?color=ffc83a" alt="Release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-black" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/partner%20adapters-8-6ce736" alt="8 partner adapters">
</p>

![Bellwar banner](docs/assets/banner.png)

## About

Tokenized stocks move every day, and every move is a story the internet wants to joke about. Bellwar puts
those jokes onchain and lets the crowd decide which one wins.

1. An AI agent, the **Bellringer**, watches the Chainlink NAV feed of every Coinbase tokenized stock on Base.
2. When a stock moves hard, it **rings the bell**: Claude drafts three memes about the move, and the agent
   opens a timed **war** in the `WarRoom` contract.
3. Anyone can **back** a meme with USDC, or enter their own meme for a $5 stake.
4. When the war closes, anyone can **settle** it. The most-backed meme **launches as a real coin** through a
   launchpad Arena, paired with the stock it is about. Winning backers get the first buy, pro rata.
5. Backers of every losing meme get **all their USDC back**. Nobody loses money for picking the wrong joke.

Every action earns soulbound **season points** with daily streaks and tiers, shown on the leaderboard.

Built for **Base Stocks Maxxing Season**, Meme & Community Economies track.

![Bellwar in action](docs/assets/demo.gif)

## Screenshots

| Home | War room |
|---|---|
| ![Home](docs/assets/home.png) | ![War room](docs/assets/war.png) |
| **Live wars** | **Onchain stats** |
| ![Wars](docs/assets/wars.png) | ![Stats](docs/assets/stats.png) |

<details>
<summary>Leaderboard and the full war page</summary>

![Leaderboard](docs/assets/leaderboard.png)

![Full war page](docs/assets/war-full.png)

</details>

## How a war works

```mermaid
flowchart LR
  A[Chainlink NAV feed moves] --> B[Bellringer rings the bell]
  B --> C[Claude drafts 3 memes]
  C --> D[War opens in WarRoom]
  D --> E[Players back memes with USDC]
  D --> F[Players enter their own meme]
  E --> G[War closes, anyone settles]
  G --> H[Winner launches on an Arena]
  H --> I[Winning backers claim coins]
  G --> J[Losing backers claim refunds]
```

## Architecture

![Bellwar architecture](docs/assets/architecture.png)

| Part | What it does | Stack |
|---|---|---|
| [`contracts/`](contracts) | `WarRoom`, `LaunchRouter`, `IArena` adapters (`MockArena`, `ClankerArena`), `SeasonPoints`, testnet mocks | Foundry, OpenZeppelin 5, Solidity 0.8.28 |
| [`app/`](app) | Wars, live war room, claim and refund, leaderboard, stats, my wars, geo gate | Next.js 16 on Cloudflare Workers (vinext), wagmi 3, viem, Base Account, Tailwind 4 |
| [`agent/`](agent) | Bellringer: reads stock feeds, detects bells, drafts memes, opens and settles wars | Node 22, viem, Anthropic SDK (Claude Opus) |
| [`docs/`](docs) | Build plan, launch kit, design notes, README assets | |

### Contracts

- **WarRoom**: timed wars with 2 to 4 memes. `back` commits USDC, `submitMeme` adds a community meme with a
  stake, `settle` is permissionless after close, `claim` pays coins to winning backers and refunds everyone
  else. If the Arena launch fails, everyone is refunded. A launch that can't happen yet (`ArenaNotReady`) keeps
  the war retryable for a day instead of refunding. An invariant fuzz test checks that no USDC is ever stuck.
- **LaunchRouter**: a registry of Arena adapters. WarRoom launches the winner through `IArena.launch`.
- **ClankerArena (mainnet)**: launches the winning meme on Clanker v5, paired with the war's tokenized stock,
  and spends the winners' USDC on the first buy in the same transaction (USDC to the stock on Aerodrome, then
  the stock into the new coin). The meme creator earns the coin's trading fee. Stocks without a deep pool are
  paired with USDC.
- **SeasonPoints**: soulbound points, daily streak bonus, tiers at 100 / 500 / 2,000 / 10,000 points.
- **Testnet mocks**: `MockUSDC` with a faucet, `MockStockToken` (8 decimals, `uiMultiplier`, Chainlink-style
  `latestRoundData`), and `MockArena` with a bonding-curve quote.

### Base integration

- **Builder Code (ERC-8021)** `bc_oke9n14n` on every transaction. The app sets `dataSuffix` in the wagmi config
  and as a `sendCalls` capability for smart wallets; the agent sets it on its viem wallet client.
- **Base Account** connector with batched calls: approve and back in one confirmation, gas paid by a CDP
  paymaster.
- **Coinbase Tokenized Stocks**: the agent reads the public Tokenized Stocks API and each stock's Chainlink NAV
  feed on Base mainnet. See [Tokenized stocks in Bellwar](#tokenized-stocks-in-bellwar).

## Tokenized stocks in Bellwar

Every war is about one real Coinbase tokenized stock on Base. The Bellringer reads the
[Tokenized Stocks API](https://api.coinbase.com/v1/tokenized-stocks) (all pages, 498 stocks when this was
written) and each stock's Chainlink NAV feed, and rings the bell on a big move. The winning meme coin then
launches **paired with that stock**.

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

All 12 have a test token on Base Sepolia, so the agent can open a war on any of them and the app shows them on the
[stats page](https://bellwar.adoranto737.workers.dev/stats). On Base mainnet, ANTc, NVDAc, AAPLc and TSLAc launch
**stock-paired** through Aerodrome pools; the others pair with USDC until a route is added. Full table with every pool and feed: [docs/PARTNERS.md](docs/PARTNERS.md#coinbase-tokenized-stocks).

## Launchpad partners (Meme and Community Economies track)

Every launchpad plugs in behind one interface, [`IArena`](contracts/src/interfaces/IArena.sol): when a war
settles, `WarRoom` hands the winners' USDC to the Arena chosen by
[`LaunchRouter`](contracts/src/LaunchRouter.sol), the Arena launches the coin, and the coins come back to the
backers. A new launchpad is one adapter plus `LaunchRouter.addArena`.

| Launchpad | What the partner offers | How Bellwar uses it | Proof | Status |
|---|---|---|---|---|
| [Clanker](https://www.clanker.world/) | $2,000, launch help, amplification | [`ClankerArena.sol`](contracts/src/arenas/ClankerArena.sol) launches the winner on Clanker v5, paired with the stock, first buy in the same transaction; the meme creator earns the fees. | Fork test on Base mainnet | **Built** |
| [o1 Exchange](https://launch.o1.exchange/) | $10,000, KOL reach, o1 Alpha feature | [`O1Arena.sol`](contracts/src/arenas/O1Arena.sol): `createLaunchAndBuy` on o1's RWA B20 launchpad, paired with the stock; creator fee rights handed to the meme creator ([#17](https://github.com/LSUDOKO/bellwar/issues/17)) | [ANTc launch: 2.0M gas, 87.3M coins, creator set](docs/PARTNERS.md#o1-exchange-o1arena) | **Built, simulated on mainnet** |
| [Stonks Exchange](https://www.thestonks.exchange/) | $25,000, narrative incubation, trader groups | [`StonksArena.sol`](contracts/src/arenas/StonksArena.sol), the FOMO Arena: the war's backers are the coin's first buyers on a stock-quoted Stonks pool ([#20](https://github.com/LSUDOKO/bellwar/issues/20)) | [ANTc launch: 2.4M gas, 88.9M coins](docs/PARTNERS.md#stonks-exchange-stonksarena-fomo-arena) | **Built, simulated on mainnet** |
| [Feel.cash](https://feel.cash/launchpad?chain=base) | $10,000, launch support, concept and lore | [`DopplerArena.sol`](contracts/src/arenas/DopplerArena.sol) launches on the Doppler stack Feel runs on, with Feel's modules, fee hook and integrator; fees to the meme creator ([#23](https://github.com/LSUDOKO/bellwar/issues/23)) | [Deployed as arena 1 on Base Sepolia; mainnet and testnet launches 3.2M gas](docs/PARTNERS.md#feelcash-dopplerarena) | **Live on Base Sepolia (arena 1)** |
| [Sento](https://sento.fun/) | $3,000, KOL access, 20% creator fee share | [`SentoArena.sol`](contracts/src/arenas/SentoArena.sol): `createToken` with the meme creator as fee recipient, then a curve buy straight to WarRoom; wars too small to graduate the coin are refunded ([#18](https://github.com/LSUDOKO/bellwar/issues/18)) | [20,000 USDC launch: whole curve bought, coin graduated](docs/PARTNERS.md#sento-sentoarena) | **Built, simulated on mainnet** |
| [Bankr](https://bankr.bot/) | $1,000, mentorship, launch support | [`BankrArena.sol`](contracts/src/arenas/BankrArena.sol) launches on Bankr's own factory with the first buy; Bankr wallets back wars through the Bankr agent or Wallet API ([#25](https://github.com/LSUDOKO/bellwar/issues/25)) | [USDC launch: 7.6M gas, creator in Bankr's fee ledger](docs/PARTNERS.md#bankr-bankrarena-and-backing-wars-from-bankr) | **Built, simulated on mainnet** |
| [Hydropump by Hydrex](https://www.hydrex.fi/hydropump) | 75% creator share of trading fees | [`HydropumpArena.sol`](contracts/src/arenas/HydropumpArena.sol) launches paired with the stock and sets the meme creator as `creatorRecipient` for the 75% share ([#24](https://github.com/LSUDOKO/bellwar/issues/24)) | [NVDAc launch: 685M coins, creatorRecipient = creator](docs/PARTNERS.md#hydropump-by-hydrex-hydropumparena) | **Built, simulated on mainnet** |
| [BaseStonk](https://basestonk.io/) | No listing fee, creator fee sharing, agent API | [`BaseStonkArena.sol`](contracts/src/arenas/BaseStonkArena.sol), the Dividend Arena: part of the coin's tax pays holders in the war's stock ([#19](https://github.com/LSUDOKO/bellwar/issues/19)) | [ANTc launch: reward token read back = ANTc](docs/PARTNERS.md#basestonk-basestonkarena-dividend-arena) | **Built, simulated on mainnet** |

"Simulated on mainnet" means the adapter's script in [`agent/scripts/`](agent/scripts/) deploys it and runs a full
launch with `eth_simulateV1` against current Base mainnet state, on the partner's real contracts, and reads back the
coins and the fee recipient. Nothing is sent. The partner launchpads (apart from Doppler) and the tokenized stocks
exist only on Base mainnet, so the live testnet app launches through `MockArena` (arena 0). The Feel.cash adapter
also runs on testnet: it is deployed at
[`0xc014…d00d`](https://sepolia.basescan.org/address/0xc014409132e701e2c364335e487120522b86d00d) and registered as
arena 1, on Doppler's Base Sepolia contracts. The other adapters wait for mainnet.

How each adapter works, the partner contracts it calls, and every simulation result: [docs/PARTNERS.md](docs/PARTNERS.md).

## Judging criteria and how Bellwar meets them

The track scores **50% traction, 25% product, 25% build in public**. Here is where Bellwar stands on each, with
links you can check yourself. Every number below is read from the chain, not from a database.

### Traction (50%)

| What counts | Where Bellwar is today | How to check |
|---|---|---|
| Real onchain usage | 12 wars opened, $10 test USDC backed, 2 backers, 1 coin launched, 210 season points issued | [`/stats`](https://bellwar.adoranto737.workers.dev/stats) reads `WarRoom.stats()` live |
| Attributed activity | Every agent and app transaction carries Builder Code `bc_oke9n14n` | The input data of any transaction below ends in the ERC-8021 suffix |
| A loop that brings people back | Daily streak bonus, tiers, a public leaderboard, a new war every time a stock moves | [`/leaderboard`](https://bellwar.adoranto737.workers.dev/leaderboard) |
| Low friction for new players | Passkey smart wallet, no seed phrase, sponsored gas, test USDC faucet in the app | Connect on the live app |

How traction grows from here: every bell is a shareable moment. Each war has its own page, and the plan in
[`docs/LAUNCH.md`](docs/LAUNCH.md) posts each new war to X and Farcaster as it opens. All traction is organic:
Bellwar does not run its own wallets to pad its numbers.

### Product (25%)

| What counts | How Bellwar does it |
|---|---|
| A clear, fun idea | Market news becomes a meme contest anyone understands at a glance |
| Fair by design | Losing backers get every cent back; settlement is permissionless; no admin can take funds |
| Real integrations | Chainlink NAV feeds, Coinbase Tokenized Stocks API, Base Account, CDP paymaster, Clanker v5 on mainnet |
| An AI that does real work | Claude writes the memes, and the agent runs the whole war on its own: open, settle, launch |
| Quality | Foundry unit, fuzz and invariant tests, a mainnet fork test against live Clanker, CI on every push, a security review in [SECURITY.md](SECURITY.md) |
| Compliance | Not available to US persons: geo gate plus a consent screen; memecoins carry no rights to any company |

### Build in public (25%)

| What counts | Where it lives |
|---|---|
| Open source from day one | This repo, with full commit history |
| Plan and progress | [`docs/PLAN.md`](docs/PLAN.md), [issues](https://github.com/LSUDOKO/bellwar/issues) |
| Launch kit | [`docs/LAUNCH.md`](docs/LAUNCH.md): demo script, X thread, daily posting cadence |
| Updates on X | Posts tag [@buildonbase](https://x.com/buildonbase) with each new war and feature |

## Onchain proof

All transactions are on Base Sepolia and carry Builder Code `bc_oke9n14n`.

### A full war, end to end (war #11)

A 6-minute NVDAc war run by [`agent/scripts/e2e-war.ts`](agent/scripts/e2e-war.ts): get test USDC, back a meme,
let the war close, settle it, launch the winner and claim the coins.

| Step | Transaction |
|---|---|
| Faucet: get test USDC | [`0xee42…1bbc`](https://sepolia.basescan.org/tx/0xee42715e5763ac48d35e612339a61157b196ded18ace393c490798fb4b071bbc) |
| Approve USDC for WarRoom | [`0x3575…cdcc`](https://sepolia.basescan.org/tx/0x35754e62dc774a71d3ca1a0a847b68986336224b49090ad97c2bb26f7d81cdcc) |
| Back meme 0 with 5 USDC | [`0xff13…c12d`](https://sepolia.basescan.org/tx/0xff1305e13ffc8a09e7605f720bdc8aad4b17617cad1db1ed2ded8b85addcc12d) |
| Settle and launch the winner | Run by the agent's `settle` command after close |
| Claim the launched coins | [`0xb2f5…d6ff`](https://sepolia.basescan.org/tx/0xb2f5477f09d985c5888d6465f18e95ffbd6c8366ef3d65178945feec49b8d6ff) |

### Wars opened by the Bellringer

| War | Stock | Transaction |
|---|---|---|
| #1 | NVDAc | [`0x6bf6…3993`](https://sepolia.basescan.org/tx/0x6bf6f3cb19f91530dc8effe6f21d50accf907897cd3e9c0a4d146ef9cc893993) |
| #2 | TSLAc | [`0x659a…4664`](https://sepolia.basescan.org/tx/0x659af594f1479b3abd0e4bc21347338474b18f15418740e99052f8b49f594664) |
| #3 | AAPLc | [`0xf280…b73a`](https://sepolia.basescan.org/tx/0xf280e65f577bf8d24372cfe26c739d7812cc82c9f567cecf14667997a03cb73a) |
| #4 | COINc | [`0x7d2a…0438`](https://sepolia.basescan.org/tx/0x7d2a659265882e008b5843998c4b8f44eafb5feedf160a5f3b11f0c02efa0438) |
| #5 | ANTc | [`0xd1aa…0ddb`](https://sepolia.basescan.org/tx/0xd1aa4fde65145322c9a27411c40ce39feb7355bbadc7a18604ef9e79bc820ddb) |
| #6 | NVDAc | [`0x4f59…1186`](https://sepolia.basescan.org/tx/0x4f59a187c19c3eca26ea50a38e4fd46bc16b9ce3f87c79cabed1a2555d721186) |
| #7 | TSLAc | [`0xc3a1…5bcf`](https://sepolia.basescan.org/tx/0xc3a16654b4a6031397c6b3801f63e64767683e99ff1cfdd36b7915bd2a945bcf) |
| #8 | AAPLc | [`0x26eb…dd28`](https://sepolia.basescan.org/tx/0x26eb8f64f44b08e89a976ee18b4b9c7368bb2415938f91f4ca37126b4301dd28) |
| #9 | COINc | [`0x7d26…1cda`](https://sepolia.basescan.org/tx/0x7d2677e768a88f23c6d21d79ceef266ce902d3ec562592961c1decc9030e1cda) |
| #10 | ANTc | [`0x7fb5…5f01`](https://sepolia.basescan.org/tx/0x7fb5abadcbed759d877e83581e9dd19425391a57e9ca930dc31f4a9bf78c5f01) |

### Check it yourself

```bash
# Live totals per WarRoom: wars, USDC backed (6 decimals), coins launched, backers
for room in 0xd6426dF00eB0Acd30251763eb55d4Cf20058Fa1C 0x0913649F0Da44608d68C8c6B2120eeD32BD588A9; do
  cast call $room "stats()(uint256,uint256,uint256,uint256)" --rpc-url https://sepolia.base.org
done
```

Every transaction ends with this Builder Code suffix:

```
62635f6f6b65396e31346e0b0080218021802180218021802180218021
```

## Contracts on Base Sepolia

Deployed at block 69855422; WarRoom v2 added on 12 December 2026. Full list in
[`deployments/base-sepolia.json`](deployments/base-sepolia.json). WarRoom v2 and DopplerArena are source-verified on
[Sourcify](https://sourcify.dev/) and Blockscout.

| Contract | Address |
|---|---|
| WarRoom v2 (new wars) | [`0xd6426dF00eB0Acd30251763eb55d4Cf20058Fa1C`](https://sepolia.basescan.org/address/0xd6426dF00eB0Acd30251763eb55d4Cf20058Fa1C) |
| WarRoom v1 (wars #0 to #11) | [`0x0913649F0Da44608d68C8c6B2120eeD32BD588A9`](https://sepolia.basescan.org/address/0x0913649F0Da44608d68C8c6B2120eeD32BD588A9) |
| DopplerArena, Feel.cash (arena 1) | [`0xc014409132e701e2c364335e487120522b86d00d`](https://sepolia.basescan.org/address/0xc014409132e701e2c364335e487120522b86d00d) |
| LaunchRouter | [`0x4fE01db4e5E41d9fE499323a77BA7bf2cCb8044b`](https://sepolia.basescan.org/address/0x4fE01db4e5E41d9fE499323a77BA7bf2cCb8044b) |
| SeasonPoints | [`0x9F320089d04F81e36434A2a8DB8679331367AEE0`](https://sepolia.basescan.org/address/0x9F320089d04F81e36434A2a8DB8679331367AEE0) |
| MockArena (arena 0) | [`0x677671c2b5C25AcF0A088D0003F8A809D29F5F2D`](https://sepolia.basescan.org/address/0x677671c2b5C25AcF0A088D0003F8A809D29F5F2D) |
| Test USDC | [`0x8800b191b65E2d40C4b5521F3d1C74B2301a4A48`](https://sepolia.basescan.org/address/0x8800b191b65E2d40C4b5521F3d1C74B2301a4A48) |
| Bellringer agent | [`0x94aAcAc65c0fE1224A79a870f9d591e2B6Bcaae4`](https://sepolia.basescan.org/address/0x94aAcAc65c0fE1224A79a870f9d591e2B6Bcaae4) |

WarRoom v2 adds a gas floor per launchpad (`setArenaLaunchGas`; Hydropump, BaseStonk and Bankr launches need 8M
to 12M gas) and hands USDC a launchpad could not spend back to the winning backers (`usdcReturned`). It reuses the
same USDC, LaunchRouter and SeasonPoints, so balances, points and arenas carry over. v1 stays live: the app lists its
wars as `v1-<id>`, the agent still settles them, and backers claim from it as before. The app's totals add both rooms.

Test stock tokens (12, each seeded with the real stock's Chainlink price):

| Stock | Address |
|---|---|
| NVDAc | [`0xb492f39D3Ced8Ff30Dbf30bA2363eaE23178B307`](https://sepolia.basescan.org/address/0xb492f39D3Ced8Ff30Dbf30bA2363eaE23178B307) |
| AAPLc | [`0xE7d7c3A2271e0F1001872C2060293d00Be15eFf3`](https://sepolia.basescan.org/address/0xE7d7c3A2271e0F1001872C2060293d00Be15eFf3) |
| METAc | [`0xc5f576Aa12B9c5E51446D3bb8dA794F4E3E7C0E7`](https://sepolia.basescan.org/address/0xc5f576Aa12B9c5E51446D3bb8dA794F4E3E7C0E7) |
| GOOGLc | [`0x518d516A6b8478B56878b11BD5b8f18a57f315A5`](https://sepolia.basescan.org/address/0x518d516A6b8478B56878b11BD5b8f18a57f315A5) |
| AMZNc | [`0x2888183ED1dF18C0A954C88e927a51B46bE5F331`](https://sepolia.basescan.org/address/0x2888183ED1dF18C0A954C88e927a51B46bE5F331) |
| TSLAc | [`0x3aDdA34b83695540a7b71856A6B8029c81a1Ec69`](https://sepolia.basescan.org/address/0x3aDdA34b83695540a7b71856A6B8029c81a1Ec69) |
| MSFTc | [`0xF849dfC36dcF4d78B3bdA17543682Ec5576Ac27a`](https://sepolia.basescan.org/address/0xF849dfC36dcF4d78B3bdA17543682Ec5576Ac27a) |
| SPCXc | [`0x14B524F032443bA73eDdAa75c96135EB155Dd811`](https://sepolia.basescan.org/address/0x14B524F032443bA73eDdAa75c96135EB155Dd811) |
| SNDKc | [`0xa1d5CC8D2AC4e2a8720a63a77A0cAAcA01d6B659`](https://sepolia.basescan.org/address/0xa1d5CC8D2AC4e2a8720a63a77A0cAAcA01d6B659) |
| MSTRc | [`0xe62b15efeC8f35e8dd2c6E9AD87845c06D4fF76e`](https://sepolia.basescan.org/address/0xe62b15efeC8f35e8dd2c6E9AD87845c06D4fF76e) |
| COINc | [`0x68ABb29989D7AeDDa2A558A67aB0166B46626B46`](https://sepolia.basescan.org/address/0x68ABb29989D7AeDDa2A558A67aB0166B46626B46) |
| ANTc | [`0x00a7cE13A16ec97A9427C6dc3f3324B3d431ebF0`](https://sepolia.basescan.org/address/0x00a7cE13A16ec97A9427C6dc3f3324B3d431ebF0) |

## Run it locally

Requirements: [Foundry](https://getfoundry.sh), Node 22, pnpm.

```bash
# 1. Contracts: install deps, test, start a local chain and deploy everything
cd contracts && ./install.sh && forge test
anvil &
forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 --broadcast \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80   # anvil's public test key

# 2. App: copy the deployed addresses from the script output into app/.env.local
cd ../app && cp .env.example .env.local && pnpm install && pnpm dev

# 3. Agent: open a war by hand (works without an API key, using template memes)
cd ../agent && cp .env.example .env && pnpm install
CHAIN=anvil RPC_URL=http://127.0.0.1:8545 WAR_ROOM=0x... STOCKS=NVDAc:0x... \
AGENT_PRIVATE_KEY=0xac09...ff80 pnpm start demo NVDAc 6.2
```

Agent commands: `once` (check bells, then settle due wars), `watch` (loop), `bell`, `settle`, `demo SYMBOL MOVE`.
Without `AGENT_PRIVATE_KEY` the agent runs as a dry run and only logs what it would do.

## Deploy to Base Sepolia

```bash
cast wallet import bellwar-deployer --interactive   # never put a key in a file
bash scripts/bridge-sepolia.sh 0.25                  # optional: bridge ETH from Ethereum Sepolia
bash scripts/deploy-sepolia.sh                       # set ETHERSCAN_API_KEY first to verify
bash scripts/add-operator.sh 0xAGENT_ADDRESS         # agent wallet: operator role + 0.01 ETH gas
```

Then set the app's `NEXT_PUBLIC_*` variables and the agent variables from the script output. For mainnet, set
`USDC_ADDRESS=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`; the script then deploys `ClankerArena` instead of the
mock.

## Tests

```bash
cd contracts && forge test          # WarRoom, SeasonPoints, invariant fuzzing of USDC solvency
BASE_RPC_URL=https://mainnet.base.org forge test --match-path test/fork/ClankerArena.fork.t.sol  # live Clanker
cd app && pnpm lint && pnpm build
cd agent && pnpm typecheck && pnpm test
cd agent && npx tsx scripts/e2e-war.ts   # a full war on Base Sepolia (needs the agent's env)
```

## Roadmap

See [docs/PLAN.md](docs/PLAN.md), the [changelog](CHANGELOG.md) and the
[issues](https://github.com/LSUDOKO/bellwar/issues). Done: the WarRoom, the Bellringer agent, Clanker plus seven
partner adapters ([docs/PARTNERS.md](docs/PARTNERS.md)), Feel.cash live as arena 1, and share cards for every war.
Next: mainnet deployment (keys and a multisig), corporate-action bells, an x402 Bellwar Signals endpoint, and the
agent posting each war to X and Farcaster.

## Security

See [SECURITY.md](SECURITY.md): Trail of Bits workflow, Slither triage, token integration review and the fixes
made. No private key is ever committed; keys live in Foundry's keystore and Doppler.

## Credits

Meme photos are CC0 or public domain from Openverse; see [`app/public/memes/CREDITS.md`](app/public/memes/CREDITS.md).
The cast and the banner are drawn in code with the anidoodle engine.

## Disclaimer

Bellwar is a game. Nothing here is financial advice. Memecoins launched by Bellwar are not stocks and give no
rights to the underlying company. Not available to US persons.
