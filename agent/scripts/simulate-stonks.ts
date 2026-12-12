// Proves a Stonks Exchange launch on real Base mainnet state without spending anything: deploys StonksArena
// inside eth_simulateV1, routes USDC into the war's stock and launches with the winners' USDC as the first buy.
// Usage: [AMOUNT_USDC=400] node --import tsx scripts/simulate-stonks.ts [ANTc|NVDAc|AAPLc|TSLAc|USDC]
import { decodeFunctionResult, type Address } from "viem";
import {
  STOCKS, USDC, arenaAddress as arena, artifact, call, creator, deployCall, erc20, recipient, report, router,
  simulate, usdcBalance,
} from "./lib/simulate.ts";

const LAUNCHER = "0xD58a240995405941cdbA41cd35d7920F2B212B4a" as Address;
const TIER = 80; // 1% fee tier
const pick = process.argv[2] ?? "ANTc";
const AMOUNT = BigInt(process.env.AMOUNT_USDC ?? 400) * 1_000_000n;
// USDC: no route, so the coin is paired with USDC itself (any token address works as the "stock").
const { stock, pool } = pick === "USDC" ? { stock: USDC, pool: undefined } : STOCKS[pick];

const art = artifact("StonksArena");
const meme = { name: "Diamond Hands", symbol: "DHANDS", uri: "ipfs://bellwar-stonks-demo", pairedStock: stock, creator };
const setup = [
  deployCall(art, [LAUNCHER, USDC, router, router, TIER]),
  ...(pool ? [call(arena, art.abi, "setRoute", [stock, { pool, maxUsdc: 0n }])] : []),
  call(arena, art.abi, "launch", [meme, AMOUNT, recipient]),
];
const overrides = usdcBalance(arena, AMOUNT);

// The coin's address comes from the launch itself. Stonks salts it with the previous blockhash, so a re-run in a
// later block deploys a different coin: re-run until the launch lands on the coin the balance reads target.
const coinOf = (r: { returnData: `0x${string}` }) =>
  (decodeFunctionResult({ abi: art.abi, functionName: "launch", data: r.returnData }) as [Address, bigint])[0];
const names = [
  "deploy", ...(pool ? ["setRoute"] : []), "launch",
  "coins to WarRoom", "arena USDC left", `arena ${pick} left`, "arena coins left", `WarRoom ${pick} swept`,
];
let coin = "0x0000000000000000000000000000000000000000" as Address;
for (let tries = 0; tries < 10; tries++) {
  const out = await simulate([
    ...setup,
    call(coin, erc20, "balanceOf", [recipient]),
    call(USDC, erc20, "balanceOf", [arena]),
    call(stock, erc20, "balanceOf", [arena]),
    call(coin, erc20, "balanceOf", [arena]),
    call(stock, erc20, "balanceOf", [recipient]),
  ], overrides);
  const launched = out[setup.length - 1];
  if (launched.status !== "0x1") report(names, out, () => false);
  if (coinOf(launched) === coin) {
    console.log(`${pick}: arena ${arena}, coin ${coin}, ${Number(AMOUNT) / 1e6} USDC, launch gasUsed ${BigInt(launched.gasUsed)}`);
    report(names, out, (i) => i >= setup.length);
    process.exit(0);
  }
  coin = coinOf(launched);
}
throw new Error("coin address kept changing between simulations (new blocks); try again");
