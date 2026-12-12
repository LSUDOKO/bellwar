// Proves a SENTO launch on real Base mainnet state without spending anything: deploys SentoArena inside
// eth_simulateV1, hands it the winners' USDC and launches with a USDC-quoted first buy.
// Usage: [AMOUNT_USDC=400] node --import tsx scripts/simulate-sento.ts
import { decodeFunctionResult, parseAbi, type Address } from "viem";
import {
  USDC, arenaAddress, artifact, call, creator, deployCall, erc20, recipient, report, router, simulate, usdcBalance,
} from "./lib/simulate.ts";

const LAUNCHPAD = "0x0b23B93E451311C8E827d8F0e62DF4A19112d6e0" as Address;
const AMOUNT = BigInt(process.env.AMOUNT_USDC ?? 400) * 1_000_000n;
const art = artifact("SentoArena");
const meme = { name: "Constitutional Pump", symbol: "CONSTPUMP", uri: "ipfs://bellwar-sento-sim", pairedStock: USDC, creator };
const funded = usdcBalance(arenaAddress, AMOUNT);
const deploy = deployCall(art, [LAUNCHPAD, USDC, router, router]);
const launch = call(arenaAddress, art.abi, "launch", [meme, AMOUNT, recipient]);

// Pass 1 learns the coin address; pass 2 replays the same launch (same salt, same address) and reads balances.
const first = await simulate([deploy, launch], funded);
report(["deploy", "launch"], first, () => false);
const [coin, bought] = decodeFunctionResult({ abi: art.abi, functionName: "launch", data: first[1].returnData }) as [Address, bigint];

const out = await simulate([
  deploy,
  launch,
  call(coin, erc20, "balanceOf", [recipient]),
  call(USDC, erc20, "balanceOf", [recipient]),
  call(USDC, erc20, "balanceOf", [arenaAddress]),
  call(coin, erc20, "balanceOf", [arenaAddress]),
  call(USDC, parseAbi(["function allowance(address,address) view returns (uint256)"]), "allowance", [arenaAddress, LAUNCHPAD]),
  // WarRoom paying a backer: SENTO blocks transfers until the coin graduates (TransferRestricted 0xcede7487).
  { ...call(coin, parseAbi(["function transfer(address,uint256) returns (bool)"]), "transfer", [creator, 1n]), from: recipient },
], funded);
const claim = out.pop()!;
console.log(`Sento: arena ${arenaAddress}, coin ${coin}, launch returned ${bought} coins, ${AMOUNT / 1_000_000n} USDC in`);
console.log(`WarRoom -> backer coin transfer: ${claim.status === "0x1" ? "ok (graduated)" : `REVERTS ${JSON.stringify(claim.error)}`}`);
report(["deploy", "launch", "coins to WarRoom", "USDC to WarRoom", "arena USDC left", "arena coins left", "arena allowance"],
  out, (i) => i >= 2);
