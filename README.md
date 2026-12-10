# Bellwar

> The market rings the bell. Memes go to war.

Bellwar turns market-moving moments for Coinbase tokenized stocks on Base into live meme battles.
An AI agent, the **Bellringer**, watches the real Chainlink NAV feeds of every tokenized stock. When one
moves hard, it drafts three memes about the move and opens a timed **war** onchain. The community backs
its favourite meme with USDC. When the war closes, the most-backed meme launches as a coin paired with
that stock through a launchpad **Arena**, and its backers get the first buy pro rata. Backers of the
losing memes get their USDC back in full.

Built for **Base Stocks Maxxing Season**, Meme & Community Economies track.

![CI](https://github.com/LSUDOKO/bellwar/actions/workflows/ci.yml/badge.svg)

## How a war works

```mermaid
flowchart LR
  A[Chainlink NAV feed moves] --> B[Bellringer rings the bell]
  B --> C[Claude drafts 3 memes]
  C --> D[War opens in WarRoom]
  D --> E[Users back memes with USDC]
  D --> F[Users submit their own meme]
  E --> G[War closes, anyone settles]
  G --> H[Winner launches on an Arena]
  H --> I[Winner backers claim coins]
  G --> J[Loser backers claim refunds]
```

Every action earns soulbound **season points** with daily streaks and tiers, shown on the leaderboard.

## What is in the repo

| Path | What | Stack |
|---|---|---|
| [`contracts/`](contracts) | `WarRoom`, `LaunchRouter`, `IArena` adapters, `SeasonPoints`, testnet mocks | Foundry, OpenZeppelin 5, Solidity 0.8.28 |
| [`app/`](app) | Wars, live war room, claim and refund, leaderboard, stats, my wars, geo gate | Next.js 16, wagmi 3, viem, Base Account, Tailwind 4 |
| [`agent/`](agent) | Bellringer: stock feed, bell detection, meme drafting, open and settle wars | Node 22, viem, Anthropic SDK |
| [`docs/PLAN.md`](docs/PLAN.md) | Build plan and milestones | |

### Contracts

- **WarRoom**: timed wars with 2 to 4 memes. `back` commits USDC, `submitMeme` adds a community meme with a stake,
  `settle` is permissionless after close, `claim` pays coins to winner backers and refunds everyone else. If the
  Arena launch fails, everyone is refunded. A launch that can't happen yet (`ArenaNotReady`) keeps the war
  retryable for a day instead of refunding. An invariant fuzz test checks no USDC is ever left stuck.
- **LaunchRouter**: registry of Arena adapters. The WarRoom launches the winner through `IArena.launch`.
- **ClankerArena (mainnet)**: launches the winning meme on Clanker v5 paired with the war's tokenized stock, and
  spends the winners' USDC on the first buy in the same transaction (USDC to the stock on Aerodrome, then the stock
  into the new coin). Coins go to WarRoom for the backers. The meme creator earns the coin's trading tax. The agent
  mines each winner's `0xcccc` address salt before settling. Stocks without a deep pool, and launches too big for
  the stock pool, are paired with USDC.
- **SeasonPoints**: soulbound points, daily streak bonus, tiers at 100 / 500 / 2,000 / 10,000 points.
- **Mocks (testnet only)**: `MockUSDC` with a faucet, `MockStockToken` (8 decimals, `uiMultiplier`,
  `balanceOfUI`, Chainlink-style `latestRoundData`), `MockArena` with a bonding-curve quote.

### Base integration

- **Builder Codes (ERC-8021)** on every transaction: the app sets `dataSuffix` in the wagmi config and as a
  `sendCalls` capability for smart wallets; the agent sets it on its viem wallet client.
- **Base Account** connector with batched calls (approve + back in one confirmation) and optional paymaster.
- **Coinbase Tokenized Stocks**: the agent reads the public Tokenized Stocks API and each stock's Chainlink NAV feed
  on Base mainnet.

### Compliance

Bellwar is not available to US persons. The app rewrites US traffic to a restricted page (`proxy.ts`, Vercel geo
header, `BLOCKED_COUNTRIES`), and asks every visitor to confirm they are not a US person before they play.
Memecoins are not stocks and carry no rights to any company.

## Run it locally

Requirements: [Foundry](https://getfoundry.sh), Node 22, pnpm 11.

```bash
# 1. Contracts: install deps, test, start a local chain and deploy everything
cd contracts && ./install.sh && forge test
anvil &
forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 --broadcast \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80   # anvil's public test key

# 2. App: copy the deployed addresses from the script output into app/.env.local
cd ../app && cp .env.example .env.local && pnpm install && pnpm dev

# 3. Agent: open a war by hand (works with no API key, using template memes)
cd ../agent && cp .env.example .env && pnpm install
CHAIN=anvil RPC_URL=http://127.0.0.1:8545 WAR_ROOM=0x... STOCKS=NVDAc:0x... \
AGENT_PRIVATE_KEY=0xac09...ff80 pnpm start demo NVDAc 6.2
```

Agent commands: `once` (check bells, then settle due wars), `watch` (loop), `bell`, `settle`, `demo SYMBOL MOVE`.
Without `AGENT_PRIVATE_KEY` the agent runs as a dry run and only logs what it would do.

## Live on Base Sepolia

Deployed at block 69855422 (full list in [`deployments/base-sepolia.json`](deployments/base-sepolia.json)):

| Contract | Address |
|---|---|
| WarRoom | [`0x0913649F0Da44608d68C8c6B2120eeD32BD588A9`](https://sepolia.basescan.org/address/0x0913649F0Da44608d68C8c6B2120eeD32BD588A9) |
| LaunchRouter | [`0x4fE01db4e5E41d9fE499323a77BA7bf2cCb8044b`](https://sepolia.basescan.org/address/0x4fE01db4e5E41d9fE499323a77BA7bf2cCb8044b) |
| SeasonPoints | [`0x9F320089d04F81e36434A2a8DB8679331367AEE0`](https://sepolia.basescan.org/address/0x9F320089d04F81e36434A2a8DB8679331367AEE0) |
| Test USDC | [`0x8800b191b65E2d40C4b5521F3d1C74B2301a4A48`](https://sepolia.basescan.org/address/0x8800b191b65E2d40C4b5521F3d1C74B2301a4A48) |
| MockArena (arena 0) | [`0x677671c2b5C25AcF0A088D0003F8A809D29F5F2D`](https://sepolia.basescan.org/address/0x677671c2b5C25AcF0A088D0003F8A809D29F5F2D) |

Test stock tokens: NVDAc, TSLAc, AAPLc, COINc, ANTc (addresses in the deployment file).

## Deploy to Base Sepolia

```bash
cast wallet import bellwar-deployer --interactive   # never put a key in a file
bash scripts/bridge-sepolia.sh 0.25                  # optional: bridge ETH from Ethereum Sepolia
bash scripts/deploy-sepolia.sh                       # set ETHERSCAN_API_KEY first to verify
bash scripts/add-operator.sh 0xAGENT_ADDRESS         # agent wallet: operator role + 0.01 ETH gas
```

Then set the `NEXT_PUBLIC_*` variables in the app and the agent variables from the script output.
For mainnet, set `USDC_ADDRESS=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` (and optionally `TREASURY`): the script
deploys `ClankerArena` instead of the mock: ANTc, NVDAc, AAPLc and TSLAc are stock-paired through Aerodrome (up to a
USDC cap per route), COINc and launches over the cap are paired with USDC.

## Tests

```bash
cd contracts && forge test          # WarRoom, SeasonPoints, invariant fuzzing of USDC solvency
BASE_RPC_URL=https://mainnet.base.org forge test --match-path test/fork/ClankerArena.fork.t.sol  # live Clanker
cd agent && node --import tsx scripts/simulate-clanker.ts ANTc   # stock-paired launch on live Base state
cd app && pnpm lint && pnpm build
cd agent && pnpm typecheck && pnpm test
```

## Roadmap

See [docs/PLAN.md](docs/PLAN.md) and the [issues](https://github.com/LSUDOKO/bellwar/issues). Next up: partner
Arena adapters (o1 Exchange, Sento, BaseStonk, Stonks Exchange; Clanker is done), an x402 Bellwar Signals
endpoint, and automatic posting to X and Farcaster.

## Security

See [SECURITY.md](SECURITY.md): Trail of Bits workflow, Slither triage, token integration review and the fixes made.

## Disclaimer

Bellwar is a game. Nothing here is financial advice. Memecoins launched by Bellwar are not stocks and give no
rights to the underlying company.
