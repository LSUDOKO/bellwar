// Proves a Feel.cash-style Doppler launch without spending anything: deploys DopplerArena inside eth_simulateV1,
// configures it with the modules of Feel's real CHOPS launch, and launches with the winners' USDC as the first buy.
// The pool copies CHOPS (WETH-quoted) with every curve shifted to the quote's price and decimals.
// Usage: [AMOUNT_USDC=400] node --import tsx scripts/simulate-feel.ts [USDC|ANTc|NVDAc|AAPLc|TSLAc] [--sepolia]
import { readFileSync } from "node:fs";
import {
  createPublicClient, decodeFunctionResult, encodeAbiParameters, http, keccak256, numberToHex, pad, parseAbi,
  parseAbiParameters, toHex, type Address, type Hex,
} from "viem";
import { base } from "viem/chains";

const sepolia = process.argv.includes("--sepolia");
if (sepolia) process.env.MAINNET_RPC_URL = process.env.SEPOLIA_RPC_URL ?? "https://sepolia.base.org";
// lib/simulate reads its RPC when imported, so pick the network first.
const lib = await import("./lib/simulate.ts");
const { STOCKS, arenaAddress: arena, artifact, call, creator, deployCall, erc20, recipient, report, router } = lib;
type Call = import("./lib/simulate.ts").Call;
type Result = import("./lib/simulate.ts").Result;

const DOPPLER = sepolia
  ? {
    bundler: "0xdddddd67579b73fddff301db92fd4a01afd4613a", tokenFactory: "0x89c261c05b5f9b6bcba07c199b8dee7cfad45292",
    governanceFactory: "0x7bd798fafc99a3b17e261f8308a8c11b56935ea1", poolInitializer: "0xbdf938149ac6a781f94faa0ed45e6a0e984c6544",
    liquidityMigrator: "0xf11066abbd329ac4bba39455340539322c222eb0", hook: "0xadb90ef4dc001cfb81ecaded2cdbda7d18487606",
  }
  : { // the modules Feel's backend sent to the Airlock for CHOPS (tx 0xeefdda8e...)
    bundler: "0xf45588e8e0b1df9db9ae7e20ece5726ae931357c", tokenFactory: "0xf1542Dd2D46394C16372FB00f2c339b53CeF2cE5",
    governanceFactory: "0xe7dfbd5b0A2C3B4464653A9beCdc489229eF090E", poolInitializer: "0xBDF938149ac6a781F94FAa0ed45E6A0e984c6544",
    liquidityMigrator: "0x6ddfED58D238Ca3195E49d8ac3d4cEa6386E5C33", hook: "0xe2aebc987592593b667ec29178d0a83929db78b6",
  };
const FEEL_INTEGRATOR = "0x3879B1Ee8389FfeFb7afd51b1bafb9fAF23d6699" as Address;
const modules = { ...DOPPLER, integrator: FEEL_INTEGRATOR } as Record<string, Address>;

const deployment = JSON.parse(readFileSync(new URL("../../deployments/base-sepolia.json", import.meta.url), "utf8"));
const USDC = (sepolia ? deployment.contracts.USDC : lib.USDC) as Address;
const pick = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "USDC";
if (sepolia && pick !== "USDC") throw new Error("Sepolia has no USDC -> stock route; run with USDC");
const { stock, pool } = pick === "USDC" ? { stock: USDC, pool: undefined } : STOCKS[pick];
const quote = pool ? stock : USDC;
const AMOUNT = BigInt(process.env.AMOUNT_USDC ?? 400) * 1_000_000n;

// CHOPS's curves, in WETH per coin (both 18 decimals): tick t = 1.0001^t WETH per coin, all supply on the curve.
const CHOPS: [number, number, bigint][] = [
  [-188000, -176400, 242743953389500000n], [-176400, -165000, 297135772882360000n],
  [-165000, -153400, 126742509655980000n], [-153400, -142000, 128533362794320000n],
  [-142000, -130400, 26210153054400000n], [-130400, -119000, 45163977769780000n],
  [-119000, -107400, 25680299580050000n], [-107400, -95800, 1000000000000000n], [-95800, -84400, 1000000000000000n],
  [-84400, -72800, 5789970873610000n], [-72800, 887200, 100000000000000000n],
];
const SPACING = 200, FAR_TICK = 887000, MAX = 887200;

// Shift the WETH curve to the quote: raw quote per raw coin = 1.0001^t * (raw USDC per raw WETH) / (raw USDC per raw quote).
const mainnet = createPublicClient({ chain: base, transport: http(process.env.BASE_MAINNET_RPC ?? "https://mainnet.base.org") });
const ethUsd = Number(await mainnet.readContract({ // Chainlink ETH/USD on Base, 8 decimals
  address: "0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70", abi: parseAbi(["function latestAnswer() view returns (int256)"]),
  functionName: "latestAnswer",
})) / 1e8;
let usdcPerQuote = 1; // raw USDC per raw quote unit
if (pool) {
  const [sqrtP] = await mainnet.readContract({ address: pool, abi: parseAbi(["function slot0() view returns (uint160,int24,uint16,uint16,uint16,bool)"]), functionName: "slot0" });
  const t0 = await mainnet.readContract({ address: pool, abi: parseAbi(["function token0() view returns (address)"]), functionName: "token0" });
  const p = (Number(sqrtP) / 2 ** 96) ** 2; // raw token1 per raw token0
  usdcPerQuote = t0.toLowerCase() === USDC.toLowerCase() ? 1 / p : p;
}
const shift = Math.round(Math.log((ethUsd * 1e-12) / usdcPerQuote) / Math.log(1.0001) / SPACING) * SPACING;
const clamp = (t: number) => Math.max(-MAX, Math.min(MAX, t));
const curves = CHOPS.map(([lo, hi, shares]) => ({
  tickLower: clamp(lo + shift), tickUpper: hi === MAX ? MAX : clamp(hi + shift), numPositions: 1, shares,
}));
const poolData = encodeAbiParameters(
  parseAbiParameters("int24, int24, (int24 tickLower, int24 tickUpper, uint16 numPositions, uint256 shares)[]"),
  [SPACING, FAR_TICK, curves],
);
// CHOPS's Rehype setup: 50% opening fee decaying to 1.5% over 15 s, every fee routed to buybackDst (the arena puts
// the creator there). Sepolia's Rehype predates the integrator config, so its InitData has one field fewer.
const dist = [0n, 10n ** 18n, 0n, 0n, 0n, 10n ** 18n, 0n, 0n] as const;
const rehypeHead = "address, address, uint24, uint24, uint32, uint32, uint8, (uint64,uint64,uint64,uint64,uint64,uint64,uint64,uint64), (address,uint96)[]";
// buybackDst is left zero here: the arena writes the meme creator into it at launch.
const rehypeVals = [quote, "0x0000000000000000000000000000000000000000", 500_000, 15_000, 15, 0, 1, dist, []] as const;
const rehype = sepolia
  ? encodeAbiParameters(parseAbiParameters(`(${rehypeHead})`), [rehypeVals as never])
  : encodeAbiParameters(parseAbiParameters(`(${rehypeHead}, (address,uint24,uint32,uint32,bool))`),
    [[...rehypeVals, ["0x0000000000000000000000000000000000000000", 0, 0, 0, false]] as never]);

// Hand the arena what the router would have sent it. Mainnet USDC (FiatToken) keeps balances in slot 9, Bellwar's
// Sepolia MockUSDC (OpenZeppelin ERC20) in slot 0.
const slot = keccak256(encodeAbiParameters(parseAbiParameters("address, uint256"), [arena, sepolia ? 0n : 9n]));
const overrides = { [USDC]: { stateDiff: { [slot]: numberToHex(AMOUNT, { size: 32 }) } } };

const art = artifact("DopplerArena");
const meme = { name: "Diamond Feels", symbol: "DFEEL", uri: "ipfs://bellwar-feel-demo", pairedStock: stock, creator };
const setup = [
  deployCall(art, [USDC, router, router]),
  call(arena, art.abi, "setModules", [modules]),
  call(arena, art.abi, "setTemplate", [quote, poolData, rehype]),
  ...(pool ? [call(arena, art.abi, "setRoute", [stock, { pool, maxUsdc: 0n }])] : []),
  call(USDC, erc20, "balanceOf", [arena]),
  call(arena, art.abi, "launch", [meme, AMOUNT, recipient]),
];
const names = [
  "deploy", "setModules", "setTemplate", ...(pool ? ["setRoute"] : []), "arena USDC in", "launch",
  "coins to WarRoom", "arena USDC left", ...(pool ? [`arena ${pick} left`] : []), "arena coins left",
];

console.log(`${sepolia ? "Base Sepolia" : "Base mainnet"}: arena ${arena}, quote ${pick}, ETH $${ethUsd.toFixed(0)}, curve shift ${shift} ticks`);
// The coin's salt includes the previous blockhash, so pin both passes on one block: the first finds the coin and
// its pool, the second reads them back.
type Logged = Result & { logs?: { address: Address; topics: Hex[]; data: Hex }[] };
const block = numberToHex(await lib.client.getBlockNumber() - 2n);
async function simulateAt(calls: Call[]): Promise<Logged[]> {
  const res = await fetch(lib.RPC, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_simulateV1",
      params: [{ blockStateCalls: [{ stateOverrides: overrides, calls }], validation: false }, block] }),
  }).then((r) => r.json());
  if (res.error) throw new Error(JSON.stringify(res.error));
  return res.result[0].calls;
}
const first = await simulateAt(setup);
const launched = first[setup.length - 1];
if (launched.status !== "0x1") report(names, first, () => false);
const [coin, bought] = decodeFunctionResult({ abi: art.abi, functionName: "launch", data: launched.returnData }) as [Address, bigint];
const INIT = keccak256(toHex("Initialize(bytes32,address,address,uint24,int24,address,uint160,int24)"));
const poolId = launched.logs?.find((l) => l.topics[0] === INIT && l.topics.slice(2).includes(pad(coin.toLowerCase() as Hex)))?.topics[1];
if (!poolId) throw new Error("no Initialize log for the coin");

const doppler = parseAbi([
  "function getPoolInfo(bytes32) view returns (address asset, address numeraire, address buybackDst)",
  "function getAssetData(address) view returns (address,address,address,address,address,address,address,uint256,uint256,address)",
  "function airlock() view returns (address)",
]);
const airlock = (await lib.client.readContract({ address: modules.bundler, abi: doppler, functionName: "airlock" })) as Address;
const out = await simulateAt([
  ...setup,
  call(coin, erc20, "balanceOf", [recipient]),
  call(USDC, erc20, "balanceOf", [arena]),
  ...(pool ? [call(stock, erc20, "balanceOf", [arena])] : []),
  call(coin, erc20, "balanceOf", [arena]),
  call(modules.hook, doppler, "getPoolInfo", [poolId]),
  call(airlock, doppler, "getAssetData", [coin]),
]);
const n = setup.length;
report(names, out.slice(0, -2), (i) => i === n - 2 || i >= n);
const [, , feeTo] = decodeFunctionResult({ abi: doppler, functionName: "getPoolInfo", data: out.at(-2)!.returnData }) as unknown as Address[];
const integrator = (decodeFunctionResult({ abi: doppler, functionName: "getAssetData", data: out.at(-1)!.returnData }) as unknown as unknown[])[9] as Address;
console.log(`coin ${coin}: ${Number(AMOUNT) / 1e6} USDC bought ${bought} (${(Number(bought) / 1e25).toFixed(3)}% of supply), launch gasUsed ${BigInt(out[n - 1].gasUsed)}`);
console.log(`Rehype fees go to ${feeTo} (creator ${feeTo === creator ? "yes" : "NO"}), Airlock integrator ${integrator} (Feel ${integrator === FEEL_INTEGRATOR ? "yes" : "NO"})`);
if (BigInt(out[n].returnData) !== bought || feeTo !== creator || integrator !== FEEL_INTEGRATOR) process.exit(1);
