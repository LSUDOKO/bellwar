# Security review

Review of the Bellwar contracts before the Base mainnet launch, using Trail of Bits'
[secure development workflow](https://github.com/crytic/building-secure-contracts) and token integration checklist.
Date: 10 December 2026. Scope: `contracts/src` (WarRoom, LaunchRouter, SeasonPoints, ClankerArena, MemeCoin).
Mocks (`MockUSDC`, `MockStockToken`, `MockArena`) are testnet-only and out of scope.

This is an internal review, not an audit. Report issues privately to the repository owner through GitHub.

## Fixed

| # | Severity | Finding | Fix |
|---|----------|---------|-----|
| 1 | High | **Gas griefing forces a refund.** `settle` is permissionless and calls the launch inside `try/catch`. A caller could pick a gas limit that starves the launch (63/64 rule) yet leaves enough for the refund path, cancelling the winner's launch. | `settle` reverts with `LowGas` unless `launchGas` (7M) is left before the launch. Sized from launches measured on live Base (`agent/scripts/simulate-war.ts`, a whole war at floor + 100k gas): worst 3.94M with route caps. A fork test also settles just above the floor, and the agent sends `settle` with an explicit gas limit, since gas estimation would otherwise pick the cheap refund path. |
| 2 | High | **A launch that isn't possible yet would refund for good.** With no salt registered, or with the stock pool's price being pushed, the launch fails and every backer is refunded, so anyone could cancel a launch. | Arenas revert with `IArena.ArenaNotReady`; `settle` bubbles it up and stays retryable instead of refunding. |
| 3 | Medium | **Funds stuck behind a broken arena.** Fix 2 alone would lock backers' USDC forever if an arena stayed not ready (dead pool, admin gone). | After `NOT_READY_GRACE` (1 day past close), `settle` refunds instead of waiting. |
| 4 | Medium | **Sandwiching the stock leg.** The launch buy swaps USDC into the stock on an existing pool, inside a permissionless call. | `ClankerArena` checks the pool's spot tick against its 10-minute TWAP (max 200 ticks, about 2%) before buying. The new coin's own pool is created in the same call, so its leg can't be front-run. |
| 5 | Medium | **Big launches into thin stock pools.** A 200k USDC launch into the AAPLc pool (about 156k USDC deep) needed 7.16M gas, over the floor, so it would refund, and it would have bought the stock at a very bad price. | Each stock route has a USDC cap (about a tenth of the pool). Above it the coin is paired with USDC instead: one leg, about 3.05M gas even at 2M USDC. With caps, the worst launch through WarRoom measured 3.94M gas. |
| 6 | Low | Admin could set `launchGas` above what a transaction may use (16.77M on Base), blocking every `settle`. | Capped at `MAX_LAUNCH_GAS` (15M). |
| 7 | Low | `ClankerArena` constructor took zero addresses; `IntegratorSet` not indexed (Slither). | Zero checks added; event indexed. |

## Slither (0.11.6, 102 detectors)

22 results remain; all reviewed and accepted:

- **reentrancy-no-eth / benign / events** in `WarRoom.settle`, `LaunchRouter.launch`, `ClankerArena.launch`: every state-changing WarRoom function is `nonReentrant`, `settled` is written before the external call, and the callees (router, admin-added arenas, Clanker) are trusted.
- **uninitialized-local** `avg` in `_checkPrice`: set in the `try` branch; the `catch` branch reverts.
- **unused-return**: `createLaunchAndBuy`'s `poolId`/`amountOut` are not needed (the coin address is checked against the prediction and coins are measured by balance); `observe`'s second array is unused.
- **low-level-calls** `slot0()`: Uniswap v3 and Aerodrome return different `slot0` tuples, so it is read raw and only the first two words are decoded.
- **assembly**: re-throws the arena's revert data unchanged.
- **timestamp**, **incorrect-equality** (SeasonPoints day streak): intended day-level comparisons.
- **missing-zero-check** on `integrator`: zero is valid and sends the whole tax share to the meme creator.
- **divide-before-multiply** in `MockArena.quote`: testnet curve, out of scope.

## Special features

- **Upgradeability:** none. No proxies, `delegatecall` or initializers.
- **ERC20 conformance:** `slither-check-erc` passes for `MemeCoin`.
- **Access control:** every admin setter is gated (`DEFAULT_ADMIN_ROLE` or `onlyOwner` with two-step ownership). `createWar` needs `OPERATOR_ROLE`; `LaunchRouter.launch` needs `LAUNCHER_ROLE` (WarRoom only); `SeasonPoints.award` needs `AWARDER_ROLE`. `settle` and `ClankerArena.registerSalt` are permissionless on purpose: the salt is checked on chain, and only the arena can use it.

## Token integration

| Token | Notes |
|-------|-------|
| USDC (Base) | Upgradeable, pausable, has a blocklist: accepted, standard for USDC. All transfers use `SafeERC20`, approvals use `forceApprove` and are reset to 0 after every launch. 6 decimals handled (`minBacking` = 1e6). |
| Clanker v5 coin | Read from verified source (`TaxLaunchToken`): fixed supply, no owner, minter, pauser or upgrade. No fee on plain transfers (the tax applies to pool swaps only), and with dividends off (Bellwar sets `dividendAllocationShare` to 0) a transfer makes no external call. The fork test checks WarRoom holds exactly `coinsBought` and pays exact pro-rata claims. Name/symbol can be edited later by the metadata role; WarRoom keeps its own copy. |
| Tokenized stocks (`0xb2…`) | Base system contracts. Bellwar never holds them: Clanker's buy adapter swaps USDC to the stock and on into the coin in one call. The mainnet simulation checks the arena ends with zero stock, USDC and coin. |

## Properties tested

- WarRoom always holds enough USDC for every refund it owes, and after all wars settle and everyone claims it holds none (`test/WarRoom.invariant.t.sol`, Foundry invariant fuzzing: 256 runs x 500 calls).
- A launch can't be turned into a refund by low gas, a missing salt, or a moved price (`WarRoom.t.sol`, `fork/ClankerArena.fork.t.sol`).
- A Clanker launch from WarRoom yields a real Clanker token ending in `cccc`, leaves no balances or allowances in the arena or router, and backers claim exact pro-rata amounts (fork test, USDC-paired).
- Stock-paired launches (USDC to ANTc, NVDAc, AAPLc or TSLAc on Aerodrome, then into the coin) succeed on live Base state with nothing left behind (`agent/scripts/simulate-clanker.ts`), and a whole war settles through WarRoom and the router at the gas floor (`agent/scripts/simulate-war.ts`). Both use `eth_simulateV1`: Foundry forks can't run Base's stock contracts.

## Trust assumptions and remaining risks

- **Admin keys.** WarRoom/LaunchRouter admin and the ClankerArena owner can pause backing, add arenas, change routes, the integrator share and the price guard. They can't move backers' funds directly. Use a multisig for these roles on mainnet.
- **Clanker config changes.** The arena reads Clanker's `configVersion` live instead of pinning it, so a Clanker fee change applies to the next launch without a revert.
- **Price-guard griefing.** Someone holding the stock pool away from its TWAP can delay a launch; after a day the war refunds. Doing so costs them arbitrage losses.
- **Slippage on the stock leg** is bounded by the 2% TWAP guard and the route's USDC cap, not by a quote. `minAmountOut` is 1 because the coin's pool is brand new.
- **USDC blocklist.** If Circle blocklists WarRoom, its USDC is frozen.

## Running the checks

```sh
cd contracts
forge test                                         # unit + invariant tests (CI)
BASE_RPC_URL=https://mainnet.base.org forge test --match-path test/fork/ClankerArena.fork.t.sol
PATH=$HOME/.config/.foundry/bin:$PATH slither . --filter-paths "lib/|test/|script/|mocks/"
cd ../agent && node --import tsx scripts/simulate-clanker.ts ANTc   # stock-paired launch on live Base
AMOUNT_USDC=15000 MAX_USDC=15000 node --import tsx scripts/simulate-war.ts AAPLc   # whole war at the gas floor
```
