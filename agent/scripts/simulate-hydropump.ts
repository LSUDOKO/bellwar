// Proves a Hydropump (Hydrex) launch on real Base mainnet state without spending anything: deploys HydropumpArena
// inside eth_simulateV1, gives it ETH for the launch fee, routes USDC into the war's stock and launches with the
// winners' USDC as the first buy. Then reads the locker to show the meme creator gets the creator fee share.
// Usage: [AMOUNT_USDC=400] node --import tsx scripts/simulate-hydropump.ts [ANTc|NVDAc|AAPLc|TSLAc|USDC]
import { decodeFunctionResult, numberToHex, parseAbi, type Address } from "viem";
import {
  STOCKS, USDC, arenaAddress as arena, artifact, call, creator, deployCall, erc20, recipient, report, router,
  simulate, usdcBalance,
} from "./lib/simulate.ts";

const LAUNCHER = "0x1a7460cfc2b44eb2ffb9879612e726bf6bf52745" as Address;
const LOCKER = "0x9c11834644C91A73AA959b01Bb7F1E148AF40D43" as Address;
const lockerAbi = parseAbi(["function creatorRecipient(address) view returns (address)"]);
const pick = process.argv[2] ?? "NVDAc";
const AMOUNT = BigInt(process.env.AMOUNT_USDC ?? 400) * 1_000_000n;
// USDC: no route, so the coin is paired with USDC itself. A stock Hydropump does not list (ANTc today) also
// falls back to USDC inside the arena.
const { stock, pool } = pick === "USDC" ? { stock: USDC, pool: undefined } : STOCKS[pick];

const art = artifact("HydropumpArena");
const meme = { name: "Wet Dog", symbol: "WDOG", uri: "ipfs://bellwar-hydropump-demo", pairedStock: stock, creator };
const setup = [
  deployCall(art, [LAUNCHER, USDC, router, router]),
  ...(pool ? [call(arena, art.abi, "setRoute", [stock, { pool, maxUsdc: 0n }])] : []),
  call(arena, art.abi, "launch", [meme, AMOUNT, recipient]),
];
// 0.01 ETH prefunded for launch fees (5e14 wei each today).
const overrides = { ...usdcBalance(arena, AMOUNT), [arena]: { balance: numberToHex(10n ** 16n) } };

// The coin's CREATE2 salt is (arena, block.timestamp), so a re-run in a later block deploys a different coin:
// re-run until the launch lands on the coin the reads target.
const coinOf = (r: { returnData: `0x${string}` }) =>
  (decodeFunctionResult({ abi: art.abi, functionName: "launch", data: r.returnData }) as [Address, bigint])[0];
const names = [
  "deploy", ...(pool ? ["setRoute"] : []), "launch",
  "coins to WarRoom", "arena USDC left", `arena ${pick} left`, "arena coins left", `WarRoom ${pick} swept`,
  "creatorRecipient",
];
let coin = "0x0000000000000000000000000000000000000000" as Address;
for (let tries = 0; tries < 6; tries++) {
  const out = await simulate([
    ...setup,
    call(coin, erc20, "balanceOf", [recipient]),
    call(USDC, erc20, "balanceOf", [arena]),
    call(stock, erc20, "balanceOf", [arena]),
    call(coin, erc20, "balanceOf", [arena]),
    call(stock, erc20, "balanceOf", [recipient]),
    call(LOCKER, lockerAbi, "creatorRecipient", [coin]),
  ], overrides);
  const launched = out[setup.length - 1];
  if (launched.status !== "0x1") report(names, out, () => false);
  if (coinOf(launched) === coin) {
    const cr = `0x${out[out.length - 1].returnData.slice(-40)}`;
    console.log(`${pick}: arena ${arena}, coin ${coin}, ${Number(AMOUNT) / 1e6} USDC, launch gasUsed ${BigInt(launched.gasUsed)}`);
    console.log(`creatorRecipient ${cr} == creator ${creator}: ${cr.toLowerCase() === creator.toLowerCase()}`);
    report(names, out, (i) => i >= setup.length && i < out.length - 1);
    process.exit(0);
  }
  coin = coinOf(launched);
}
throw new Error("coin address kept changing between simulations (new blocks); try again");
