// Proves a stock-paired Clanker launch on real Base mainnet state without spending anything:
// deploys ClankerArena inside eth_simulateV1, registers a mined salt and launches with 400 USDC.
// Base's tokenized stocks are system contracts that Foundry forks can't execute, so this replaces a fork test.
// Usage: [AMOUNT_USDC=400] node --import tsx scripts/simulate-clanker.ts [ANTc|NVDAc|AAPLc|TSLAc]
import { readFileSync } from "node:fs";
import {
  createPublicClient, decodeFunctionResult, encodeDeployData, encodeFunctionData, encodeAbiParameters,
  getContractAddress, http, keccak256, numberToHex, parseAbi, type Address, type Hex,
} from "viem";
import { base } from "viem/chains";
import { mineSalt } from "../src/clanker.ts";

const RPC = process.env.MAINNET_RPC_URL ?? "https://mainnet.base.org";
const FACTORY = "0x572e88D3cD7f23E4241EB6ceDD96667271bF09A0";
const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const STOCKS: Record<string, { stock: Address; pool: Address }> = {
  ANTc: { stock: "0xb20000000000000000000016e38FD364d271Ba28", pool: "0x599C4225FE90214795a0be228D20d7680f8CED15" },
  NVDAc: { stock: "0xb20000000000000000000078ee7ce2fE4908108C", pool: "0xF668e21993f0ACd7ab00BB1cFbAeD0df28A3C8EC" },
  AAPLc: { stock: "0xb200000000000000000000C2e324d24d7eEcd1fb", pool: "0xF5FCB9CDAFcE67d50AfEf298F88E709d2B946BA6" },
  TSLAc: { stock: "0xb2000000000000000000001e800a7f5189430cD0", pool: "0x7A33000372f3F028f074182CCb9d16cBEEfBF920" },
};
const pick = process.argv[2] ?? "ANTc";
const { stock, pool } = STOCKS[pick];
const AMOUNT = BigInt(process.env.AMOUNT_USDC ?? 400) * 1_000_000n;

const art = JSON.parse(readFileSync(new URL("../../contracts/out/ClankerArena.sol/ClankerArena.json", import.meta.url), "utf8"));
const abi = art.abi;
const erc20 = parseAbi(["function balanceOf(address) view returns (uint256)", "function allowance(address,address) view returns (uint256)"]);
const client = createPublicClient({ chain: base, transport: http(RPC) });

const router = "0x00000000000000000000000000000000b311ba11" as Address; // stands in for LaunchRouter
const recipient = "0x00000000000000000000000000000000b311ba12" as Address; // stands in for WarRoom
const arena = getContractAddress({ from: router, nonce: 0n });
const meme = { name: "Constitutional Pump", symbol: "CONSTPUMP", uri: "ANT up and it asked permission first", pairedStock: stock, creator: "0x94aAcAc65c0fE1224A79a870f9d591e2B6Bcaae4" as Address };

const deploy = { from: router, data: encodeDeployData({ abi, bytecode: art.bytecode.object, args: [FACTORY, USDC, router, router, recipient] }) };
const call = (to: Address, fn: string, args: unknown[] = [], a = abi) => ({ from: router, to, data: encodeFunctionData({ abi: a, functionName: fn, args }) });
// USDC (FiatToken) keeps balances in mapping slot 9: hand the arena what the router would have sent it.
const usdcSlot = keccak256(encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [arena, 9n]));

async function simulate(calls: object[]) {
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0", id: 1, method: "eth_simulateV1",
      params: [{ blockStateCalls: [{ stateOverrides: { [USDC]: { stateDiff: { [usdcSlot]: numberToHex(AMOUNT, { size: 32 }) } } }, calls }], validation: false }, "latest"],
    }),
  }).then((r) => r.json());
  if (res.error) throw new Error(JSON.stringify(res.error));
  return res.result[0].calls as { status: string; returnData: Hex; gasUsed: Hex; error?: unknown }[];
}

const [, h] = await simulate([deploy, call(arena, "initCodeHash", [meme])]);
const hash = decodeFunctionResult({ abi, functionName: "initCodeHash", data: h.returnData }) as Hex;
const deployer = await client.readContract({ address: FACTORY, abi: parseAbi(["function tokenDeployer() view returns (address)"]), functionName: "tokenDeployer" });
const salt = mineSalt(hash, deployer, arena);
const coin = (await simulate([deploy, call(arena, "predictToken", [hash, salt])]).then((r) =>
  decodeFunctionResult({ abi, functionName: "predictToken", data: r[1].returnData }))) as Address;
console.log(`${pick}: arena ${arena}, salt ${salt}, coin ${coin}`);

const out = await simulate([
  deploy,
  call(arena, "setRoute", [stock, { swapType: 4, pool, fee: 0, tickSpacing: 10, maxUsdc: BigInt(process.env.MAX_USDC ?? 0) * 1_000_000n }]),
  call(arena, "registerSalt", [meme, salt]),
  call(arena, "launch", [meme, AMOUNT, recipient]),
  call(coin, "balanceOf", [recipient], erc20),
  call(USDC, "balanceOf", [arena], erc20),
  call(stock, "balanceOf", [arena], erc20),
  call(coin, "balanceOf", [arena], erc20),
]);
const names = ["deploy", "setRoute", "registerSalt", "launch", "coins to WarRoom", "arena USDC left", `arena ${pick} left`, "arena coins left"];
out.forEach((c, i) => {
  const v = i >= 4 && c.status === "0x1" ? BigInt(c.returnData).toString() : c.returnData.slice(0, 140);
  console.log(`${names[i].padEnd(18)} ${c.status === "0x1" ? "ok  " : "FAIL"} gas ${BigInt(c.gasUsed)}  ${v}`, c.error ? JSON.stringify(c.error) : "");
});
if (out[3].status !== "0x1") process.exit(1);
