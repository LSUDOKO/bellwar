# Changelog

All notable changes to Bellwar. Dates are UTC.

## [1.0.0] - 2026-12-12

The hackathon submission build for Base "Stocks Maxxing Season", Meme and Community Economies track.

### Contracts
- `WarRoom`: timed meme wars backed in USDC; the most-backed meme launches as a coin and backers claim it pro rata.
- `WarRoom` v2 on Base Sepolia: a gas floor per launchpad (`setArenaLaunchGas`) and unspent launch USDC returned
  to the winning backers (`usdcReturned`). v1 stays live for wars #0 to #11.
- `LaunchRouter` with the `IArena` interface, and nine adapters: `MockArena` (testnet), `ClankerArena`,
  `O1Arena`, `StonksArena`, `DopplerArena` (Feel.cash), `SentoArena`, `BankrArena`, `HydropumpArena` and
  `BaseStonkArena`, the stock-paired ones on a shared `StockQuoteArena` base.
- `SeasonPoints`: soulbound points with streaks, tiers and a paged roster.
- Security review in `SECURITY.md`: Slither triage, Trail of Bits checklist, invariant fuzzing, Base fork tests.

### Live on Base Sepolia
- WarRoom v2 `0xd6426dF00eB0Acd30251763eb55d4Cf20058Fa1C` and DopplerArena (arena 1)
  `0xc014409132e701e2c364335e487120522b86d00d`, both source-verified on Sourcify.
- Twelve test tokenized stocks seeded with real Chainlink prices.

### Agent
- The Bellringer reads Coinbase tokenized stocks and Chainlink NAV feeds on Base mainnet, rings a bell on big
  moves, drafts memes with Claude, and opens and settles wars with the Builder Code on every transaction.
- Settles wars in the live and the legacy WarRoom.
- An `eth_simulateV1` script per partner adapter that proves a full launch against Base mainnet state.

### App
- Next.js 16 on Cloudflare Workers (vinext) with Base Account, a paymaster and ERC-8021 Builder Code attribution.
- War list, war room (back, submit a meme, settle, claim), leaderboard, stats and My wars, over both WarRooms.
- Downloadable 1200x630 share card for every war, plus a share-to-X link.

### Docs
- README with architecture, onchain proof and judging criteria; `docs/PARTNERS.md` with every partner
  integration and its proof; `docs/LAUNCH.md` build-in-public kit.
