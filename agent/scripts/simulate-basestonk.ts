// Proves a BaseStonk (Dividend Arena) launch on real Base mainnet state without spending anything: deploys
// BaseStonkArena inside eth_simulateV1, routes USDC into the war's stock, launches on AdvancedLauncherV7 with the
// winners' USDC as the first buy, then reads the coin's HolderRewards tracker to show holders are paid in the stock.
// USDC: the stock (ANTc) has no route, so the coin pairs with USDC and the tracker converts into ANTc via a basket.
// Usage: [AMOUNT_USDC=400] node --import tsx scripts/simulate-basestonk.ts [ANTc|NVDAc|AAPLc|TSLAc|USDC]
import { decodeFunctionResult, parseAbi, type Address, type Hex } from "viem";
import {
  STOCKS, USDC, arenaAddress as arena, artifact, call, creator, deployCall, erc20, recipient, report, router,
  simulate, usdcBalance,
} from "./lib/simulate.ts";

const LAUNCHER = "0x4BC0E8c2caaB145612956652A5668864FfcC7AF7" as Address;
// AdvancedLaunchTokenV7's creation code inside the launcher's runtime code (checked against a real launch).
const TOKEN_CODE_OFFSET = 17071n;
const TOKEN_CODE_LENGTH = 7178n;
const pick = process.argv[2] ?? "ANTc";
const AMOUNT = BigInt(process.env.AMOUNT_USDC ?? 400) * 1_000_000n;
const { stock, pool } = pick === "USDC" ? { stock: STOCKS.ANTc.stock, pool: undefined } : STOCKS[pick];
const quote = pool ? stock : USDC;

const art = artifact("BaseStonkArena");
const tokenAbi = parseAbi(["function rewardTracker() view returns (address)"]);
const trackerAbi = parseAbi([
  "function rewardToken() view returns (address)",
  "function basketSize() view returns (uint256)",
  "function basketSlot(uint256) view returns (address,uint16,uint256,uint256)",
  "function basketRenounced() view returns (bool)",
]);
const meme = { name: "Dividend Diamonds", symbol: "DIVD", uri: "ipfs://bellwar-basestonk-demo", pairedStock: stock, creator };
const setup = [
  deployCall(art, [LAUNCHER, USDC, router, router, TOKEN_CODE_OFFSET, TOKEN_CODE_LENGTH]),
  ...(pool ? [call(arena, art.abi, "setRoute", [stock, { pool, maxUsdc: 0n }])] : []),
  call(arena, art.abi, "launch", [meme, AMOUNT, recipient]),
];
const overrides = usdcBalance(arena, AMOUNT);
const zero = "0x0000000000000000000000000000000000000000" as Address;
const addr = (d: Hex) => `0x${d.slice(26, 66)}` as Address;
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

// The coin and its tracker come from the launch, so simulate once to learn them, then again to read them.
const reads = (coin: Address, tracker: Address) => [
  call(coin, erc20, "balanceOf", [recipient]),
  call(USDC, erc20, "balanceOf", [arena]),
  call(stock, erc20, "balanceOf", [arena]),
  call(coin, erc20, "balanceOf", [arena]),
  call(quote, erc20, "balanceOf", [recipient]),
  call(coin, tokenAbi, "rewardTracker"),
  call(tracker, trackerAbi, "rewardToken"),
  call(tracker, trackerAbi, "basketRenounced"),
  call(tracker, trackerAbi, "basketSize"),
  ...(pool ? [] : [call(tracker, trackerAbi, "basketSlot", [0n])]),
];
let coin = zero, tracker = zero;
let out = await simulate([...setup, ...reads(coin, tracker)], overrides);
for (let pass = 0; pass < 3; pass++) {
  const launched = out[setup.length - 1];
  if (launched.status !== "0x1") break;
  const c = (decodeFunctionResult({ abi: art.abi, functionName: "launch", data: launched.returnData }) as [Address, bigint])[0];
  const r = out[setup.length + 5];
  const t = r.status === "0x1" && r.returnData.length === 66 ? addr(r.returnData) : zero;
  if (c === coin && t === tracker) break;
  coin = c;
  tracker = t;
  out = await simulate([...setup, ...reads(coin, tracker)], overrides);
}

const launched = out[setup.length - 1];
console.log(`${pick}: arena ${arena}, coin ${coin}, quote ${quote === USDC ? "USDC" : pick}, ${Number(AMOUNT) / 1e6} USDC, launch gasUsed ${BigInt(launched.gasUsed)}`);
const names = [
  "deploy", ...(pool ? ["setRoute"] : []), "launch",
  "coins to WarRoom", "arena USDC left", `arena ${pick === "USDC" ? "ANTc" : pick} left`, "arena coins left",
  `WarRoom ${quote === USDC ? "USDC" : pick} swept`, "coin.rewardTracker", "tracker.rewardToken", "basketRenounced",
  "basketSize", ...(pool ? [] : ["basketSlot(0)"]),
];
const numeric = (i: number) => i >= setup.length && i < setup.length + 5 || i === setup.length + 8;
report(names, out, numeric);
const rewardToken = addr(out[setup.length + 6].returnData);
console.log(`tracker ${tracker} pays in ${same(rewardToken, stock) ? pick : same(rewardToken, USDC) ? "USDC" : rewardToken}` +
  (pool ? "" : `, basket slot 0 = ${same(addr(out[setup.length + 9].returnData), stock) ? "ANTc" : "?"} (weight ${BigInt("0x" + out[setup.length + 9].returnData.slice(66, 130))} bps)`));
