// Runs a whole war on live Base mainnet state with eth_simulateV1, nothing spent: deploys the Bellwar stack with
// ClankerArena, opens a war on a stock, backs it, then settles in a block an hour later with only just over the
// gas floor (WarRoom.launchGas + 100k). Proves the floor is enough for a stock-paired launch through the router.
// Usage: [AMOUNT_USDC=200000] node --import tsx scripts/simulate-war.ts [ANTc|NVDAc|AAPLc|TSLAc]
import { readFileSync } from "node:fs";
import {
  createPublicClient, decodeFunctionResult, encodeAbiParameters, encodeDeployData, encodeFunctionData,
  getContractAddress, http, keccak256, numberToHex, parseAbi, toHex, type Abi, type Address, type Hex,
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
const AMOUNT = BigInt(process.env.AMOUNT_USDC ?? 200_000) * 1_000_000n;

const load = (n: string) => JSON.parse(readFileSync(new URL(`../../contracts/out/${n}.sol/${n}.json`, import.meta.url), "utf8"));
const [R, P, W, A] = ["LaunchRouter", "SeasonPoints", "WarRoom", "ClankerArena"].map(load);
const client = createPublicClient({ chain: base, transport: http(RPC) });

const admin = "0x00000000000000000000000000000000b311ba11" as Address;
const backer = "0x00000000000000000000000000000000b311ba13" as Address;
const [router, pts, room, arena] = [0n, 1n, 2n, 3n].map((nonce) => getContractAddress({ from: admin, nonce }));
const meme = { name: "Constitutional Pump", symbol: "CONSTPUMP", uri: "ANT up and it asked permission first", creator: "0x94aAcAc65c0fE1224A79a870f9d591e2B6Bcaae4" as Address };
const memes = [meme, { ...meme, name: "Context Window Shopping", symbol: "CTXWIN" }];
const p = { ...meme, pairedStock: stock };

const deploy = (art: { abi: Abi; bytecode: { object: Hex } }, args: unknown[]) => ({ from: admin, data: encodeDeployData({ abi: art.abi, bytecode: art.bytecode.object, args }) });
const call = (from: Address, to: Address, abi: Abi, fn: string, args: unknown[] = [], gas?: bigint) =>
  ({ from, to, data: encodeFunctionData({ abi, functionName: fn, args }), ...(gas ? { gas: toHex(gas) } : {}) });
const role = (n: string) => keccak256(toHex(n));
const usdcSlot = keccak256(encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [backer, 9n]));

async function simulate(blocks: object[]) {
  const res = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_simulateV1", params: [{ blockStateCalls: blocks, validation: false }, "latest"] }) }).then((r) => r.json());
  if (res.error) throw new Error(JSON.stringify(res.error));
  return res.result as { calls: { status: string; returnData: Hex; gasUsed: Hex; error?: unknown }[] }[];
}

const setup = [
  deploy(R, [USDC, admin]), deploy(P, [admin, 1n]), deploy(W, [USDC, router, pts, admin]), deploy(A, [FACTORY, USDC, router, admin, admin]),
  call(admin, router, R.abi, "addArena", [arena]),
  call(admin, router, R.abi, "grantRole", [role("LAUNCHER_ROLE"), room]),
  call(admin, pts, P.abi, "grantRole", [role("AWARDER_ROLE"), room]),
  call(admin, room, W.abi, "grantRole", [role("OPERATOR_ROLE"), admin]),
  call(admin, arena, A.abi, "setRoute", [stock, { swapType: 4, pool, fee: 0, tickSpacing: 10, maxUsdc: BigInt(process.env.MAX_USDC ?? 0) * 1_000_000n }]),
];
// Mine the winner's salt from the arena's own initCodeHash.
const [pre] = await simulate([{ calls: [...setup, call(admin, arena, A.abi, "initCodeHash", [p])] }]);
const hash = decodeFunctionResult({ abi: A.abi, functionName: "initCodeHash", data: pre.calls[setup.length].returnData }) as Hex;
const deployer = await client.readContract({ address: FACTORY, abi: parseAbi(["function tokenDeployer() view returns (address)"]), functionName: "tokenDeployer" });
const salt = mineSalt(hash, deployer, arena);

const now = (await client.getBlock()).timestamp;
const floor = BigInt(process.env.SETTLE_GAS ?? 7_000_000);
const out = await simulate([
  {
    blockOverrides: { time: numberToHex(now + 12n) },
    stateOverrides: { [USDC]: { stateDiff: { [usdcSlot]: numberToHex(AMOUNT, { size: 32 }) } } },
    calls: [
      ...setup,
      call(admin, room, W.abi, "createWar", [stock, `${pick} +6%`, 3600n, 0, memes]),
      call(backer, USDC, parseAbi(["function approve(address,uint256) returns (bool)"]), "approve", [room, AMOUNT]),
      call(backer, room, W.abi, "back", [0n, 0n, AMOUNT]),
      call(admin, arena, A.abi, "registerSalt", [p, salt]),
    ],
  },
  {
    blockOverrides: { time: numberToHex(now + 12n + 3601n) },
    calls: [call(admin, room, W.abi, "launchGas"), call(admin, room, W.abi, "settle", [0n], floor + 100_000n), call(admin, room, W.abi, "getWar", [0n])],
  },
]);
const failed = out.flatMap((b) => b.calls).findIndex((c) => c.status !== "0x1");
if (failed >= 0) throw new Error(`call ${failed} failed: ${JSON.stringify(out.flatMap((b) => b.calls)[failed])}`);
const [lg, settle, war] = out[1].calls;
const w = decodeFunctionResult({ abi: W.abi, functionName: "getWar", data: war.returnData }) as { launched: boolean; coin: Address; coinsBought: bigint };
console.log(`${pick}, ${AMOUNT / 1_000_000n} USDC: launchGas ${BigInt(lg.returnData)}, settle sent with ${floor + 100_000n} gas, used ${BigInt(settle.gasUsed)}`);
console.log(`launched ${w.launched}, coin ${w.coin}, coins ${w.coinsBought}`);
if (!w.launched) process.exit(1);
