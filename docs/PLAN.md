# Bellwar: build plan

## Judging target (Stocks Maxxing, @base 2026-11-05)
- 50% Traction: real usage verified onchain. Every transaction carries a Builder Code (ERC-8021).
- 25% Product: utility, creativity, execution. One core loop working end to end.
- 25% Build in public: dated progress posts and community growth.

## Core loop
1. **Bell**: the Bellringer agent detects a market event for a tokenized stock (price move from a NAV/Chainlink feed, or a corporate action).
2. **Draft**: the agent drafts three memes (name, ticker, caption, image) from the real event.
3. **War**: a timed war opens onchain in `WarRoom`. Users back a meme by committing USDC.
4. **Settle**: when the war closes, the meme with the most backing wins and launches through `LaunchRouter` on an Arena (a partner launchpad adapter). The pooled USDC is the first buy.
5. **Claim**: backers of the winner claim the launched coin pro rata. Backers of the losers claim a full refund.
6. **Points**: every action earns season points; streaks and badges are soulbound.

## Architecture
| Package | What | Stack |
|---|---|---|
| `contracts/` | WarRoom, LaunchRouter, Arena adapters, SeasonPoints, testnet mocks | Foundry, OpenZeppelin 5 |
| `app/` | Mini app: wars, war room, stats, leaderboard, profile | Next.js, wagmi, viem, ox (Builder Codes), Tailwind |
| `agent/` | Bellringer: bell detection, meme drafting, war ops, posting | Node/TypeScript, viem, Claude API |

## Networks
- **Now:** Base Sepolia (84532), with mock USDC, mock stock tokens (B20-like: `uiMultiplier`, `balanceOfUI`) and a mock launchpad Arena.
- **Later:** Base mainnet (8453), with real USDC, Coinbase tokenized stocks, and partner Arena adapters.

## Milestones
- [x] **M1 Core contracts**: WarRoom, LaunchRouter, MockArena, SeasonPoints, tests, deploy script.
- [x] **M2 App**: wallet + Builder Codes, war list, war room, backing, claim/refund, stats, leaderboard.
- [x] **M3 Bellringer agent** (price-move bells; corporate actions next): Tokenized Stocks API client, bell detection, meme drafting, open/settle wars.
- [ ] **M4 Arenas (mainnet)**: Clanker, o1, Sento, BaseStonk, Stonks Exchange adapters, once launch-from-contract paths are confirmed.
- [ ] **M5 Growth** (share-to-X and meme cards done): x402 Bellwar Signals, share cards, X/Farcaster posting, community-submitted memes.

## Compliance
- Not available to US persons (Base FAQ: projects that enable trading for US users are ineligible).
- Stock-token transfers are checked with `isAuthorized(policyId, account)` on mainnet.
- Memes are culture, not investment advice.

## Status (2026-12-09)
- Contracts: 18 tests pass, including a 256-run fuzz test that no USDC stays in the WarRoom.
- Local end to end on anvil: agent opened a war, two users backed and one submitted a meme, settle launched the
  winner, both claims paid out, WarRoom balance back to 0, agent tx carries the Builder Code suffix.
- App: production build, lint and typecheck pass; pages render live onchain data; US traffic gets the restricted page.
- Next: deploy to Base Sepolia, then mainnet Arena adapters.
