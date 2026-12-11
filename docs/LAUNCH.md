# Launch kit

Live app: https://bellwar.adoranto737.workers.dev (Base Sepolia)
Repo: https://github.com/LSUDOKO/bellwar

## Loom demo script (about 2 minutes)

| Time | Show | Say |
|---|---|---|
| 0:00–0:10 | Home page, live wars grid | "Bellwar: when a tokenized stock on Base moves, memes go to war." |
| 0:10–0:30 | Agent terminal: `[bell] 7 NAV feeds read on Base mainnet` | "The Bellringer agent reads the real Chainlink NAV feed of every Coinbase tokenized stock. A big move rings the bell, Claude drafts three memes, and the agent opens a war onchain." |
| 0:30–0:55 | Open a war, photos and captions, countdown | "Each war is paired with the stock that moved. Pick the meme you believe in." |
| 0:55–1:20 | Connect Base Account, faucet, back $5, sponsored-gas popup | "Backing is one tap with a smart wallet. Gas is sponsored, every transaction carries our Builder Code." |
| 1:20–1:40 | Settled test war: winner launched, claim button | "When the clock runs out anyone can settle. The most-backed meme launches as a coin paired with the stock, backers claim first, losing backers get a full refund." |
| 1:40–1:55 | Leaderboard and stats | "Every action earns soulbound season points with streaks and tiers." |
| 1:55–2:00 | Logo | "Bellwar. The market rings the bell." |

## X thread (tag @buildonbase)

1. The market rings the bell. Memes go to war.

   Bellwar is live on Base Sepolia: an AI agent watches every Coinbase tokenized stock, and when one moves, it opens a meme war. Back your meme, the winner launches. https://bellwar.adoranto737.workers.dev

2. How it works:
   - Chainlink NAV feed moves
   - The Bellringer agent drafts 3 memes with Claude
   - You back one with USDC
   - Most-backed meme launches as a coin paired with the stock
   - Losers get refunded in full

3. Built for #StocksMaxxingSeason with Base Account, sponsored gas and Builder Codes. Open source: https://github.com/LSUDOKO/bellwar

4. 10 wars are live right now on NVDA, TSLA, AAPL, COIN and ANT. Which meme are you backing? @buildonbase

Build-in-public cadence: post once a day until judging (a war that settled, a new feature, a stat from /stats).

## Submission text

**One line:** Bellwar turns tokenized-stock moves on Base into live meme wars: an AI agent opens a war, the community backs memes with USDC, and the winner launches as a coin paired with the stock.

**What it does:** The Bellringer agent reads Chainlink NAV feeds for every Coinbase tokenized stock on Base. A move past the threshold rings the bell; Claude drafts three memes and the agent opens a timed war in the WarRoom contract. Users back memes with USDC (gas sponsored via paymaster, Base Account), or submit their own. At close, the most-backed meme launches through an Arena adapter (Clanker v5 on mainnet, mock arena on testnet) paired with the stock; winning backers claim coins pro rata, everyone else is refunded. Season points, streaks and a leaderboard reward participation.

**Stack:** Foundry contracts (WarRoom, LaunchRouter, SeasonPoints, ClankerArena), Next.js 16 on Cloudflare Workers, wagmi/viem, Base Account, CDP Paymaster, Builder Code attribution (ERC-8021), Node agent with the Anthropic SDK.

**Testnet note:** deployed on Base Sepolia (Official Rules §5). Mainnet ClankerArena is built and fork-tested.
