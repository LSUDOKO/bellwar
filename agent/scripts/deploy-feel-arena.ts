/**
 * Deploys DopplerArena (the Feel.cash adapter) on Base Sepolia against Doppler's testnet stack, configures it the
 * way simulate-feel.ts --sepolia proves it works, and registers it with Bellwar's LaunchRouter.
 *
 *   doppler run -p bellwar -c dev -- env NODE_OPTIONS= npx tsx scripts/deploy-feel-arena.ts
 *
 * Uses the agent wallet, so every transaction carries the Builder Code. Registering the arena needs the
 * LaunchRouter admin (the deployer key); when the agent wallet is not admin the script prints that call instead.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { Attribution } from "ox/erc8021";
import {
  createPublicClient, createWalletClient, encodeAbiParameters, encodeFunctionData, http, parseAbi, parseAbiParameters, type Address,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { base } from "viem/chains";
import { publicClient } from "../src/chain.ts";
import { config } from "../src/config.ts";

if (config.chain.id !== 84532) throw new Error("deploy-feel-arena only runs on Base Sepolia");
if (!config.privateKey) throw new Error("AGENT_PRIVATE_KEY is not set");

const deploymentsPath = new URL("../../deployments/base-sepolia.json", import.meta.url);
const deployments = JSON.parse(readFileSync(deploymentsPath, "utf8"));
if (deployments.contracts.DopplerArena && !process.argv.includes("--force")) throw new Error(`already deployed: ${deployments.contracts.DopplerArena}`);
const out = process.env.FORGE_OUT ?? "out";
const art = JSON.parse(
  readFileSync(new URL(`../../contracts/${out}/DopplerArena.sol/DopplerArena.json`, import.meta.url), "utf8"),
);
const USDC = deployments.contracts.USDC as Address;
const ROUTER = deployments.contracts.LaunchRouter as Address;

// Doppler's Base Sepolia stack (Airlock 0x3411...1c6e); Feel's integrator address is kept for attribution.
const modules = {
  bundler: "0xdddddd67579b73fddff301db92fd4a01afd4613a", tokenFactory: "0x89c261c05b5f9b6bcba07c199b8dee7cfad45292",
  governanceFactory: "0x7bd798fafc99a3b17e261f8308a8c11b56935ea1", poolInitializer: "0xbdf938149ac6a781f94faa0ed45e6a0e984c6544",
  liquidityMigrator: "0xf11066abbd329ac4bba39455340539322c222eb0", hook: "0xadb90ef4dc001cfb81ecaded2cdbda7d18487606",
  integrator: "0x3879B1Ee8389FfeFb7afd51b1bafb9fAF23d6699",
} as Record<string, Address>;

// Same template as simulate-feel.ts: Feel's CHOPS curves (WETH-quoted) shifted to a 6-decimal USDC quote at today's
// ETH price, and CHOPS's Rehype fees (50% decaying to 1.5% over 15 s) with the creator filled in at launch.
const CHOPS: [number, number, bigint][] = [
  [-188000, -176400, 242743953389500000n], [-176400, -165000, 297135772882360000n],
  [-165000, -153400, 126742509655980000n], [-153400, -142000, 128533362794320000n],
  [-142000, -130400, 26210153054400000n], [-130400, -119000, 45163977769780000n],
  [-119000, -107400, 25680299580050000n], [-107400, -95800, 1000000000000000n], [-95800, -84400, 1000000000000000n],
  [-84400, -72800, 5789970873610000n], [-72800, 887200, 100000000000000000n],
];
const SPACING = 200, FAR_TICK = 887000, MAX = 887200;
const mainnet = createPublicClient({ chain: base, transport: http(process.env.BASE_MAINNET_RPC ?? "https://mainnet.base.org") });
const ethUsd = Number(await mainnet.readContract({
  address: "0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70", abi: parseAbi(["function latestAnswer() view returns (int256)"]),
  functionName: "latestAnswer",
})) / 1e8;
const shift = Math.round(Math.log(ethUsd * 1e-12) / Math.log(1.0001) / SPACING) * SPACING;
const clamp = (t: number) => Math.max(-MAX, Math.min(MAX, t));
const curves = CHOPS.map(([lo, hi, shares]) => ({
  tickLower: clamp(lo + shift), tickUpper: hi === MAX ? MAX : clamp(hi + shift), numPositions: 1, shares,
}));
const poolData = encodeAbiParameters(
  parseAbiParameters("int24, int24, (int24 tickLower, int24 tickUpper, uint16 numPositions, uint256 shares)[]"),
  [SPACING, FAR_TICK, curves],
);
const dist = [0n, 10n ** 18n, 0n, 0n, 0n, 10n ** 18n, 0n, 0n] as const;
const rehype = encodeAbiParameters(
  parseAbiParameters("(address, address, uint24, uint24, uint32, uint32, uint8, (uint64,uint64,uint64,uint64,uint64,uint64,uint64,uint64), (address,uint96)[])"),
  [[USDC, "0x0000000000000000000000000000000000000000", 500_000, 15_000, 15, 0, 1, dist, []] as never],
);

const account = privateKeyToAccount(config.privateKey);
const wallet = createWalletClient({
  account, chain: config.chain, transport: http(config.rpcUrl),
  dataSuffix: Attribution.toDataSuffix({ codes: [config.builderCode] }),
});
async function confirm(label: string, hash: Hex) {
  const r = await publicClient.waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw new Error(`${label} failed: ${hash}`);
  console.log(`${label}: ${hash}`);
  return r;
}

const deployed = await confirm("deploy DopplerArena", await wallet.deployContract({
  abi: art.abi, bytecode: art.bytecode.object as Hex, args: [USDC, ROUTER, account.address],
}));
const arena = deployed.contractAddress!;
deployments.contracts.DopplerArena = arena;
writeFileSync(deploymentsPath, JSON.stringify(deployments, null, 2) + "\n");
console.log(`DopplerArena ${arena}`);

await confirm("setModules", await wallet.writeContract({ address: arena, abi: art.abi, functionName: "setModules", args: [modules] }));
await confirm("setTemplate USDC", await wallet.writeContract({
  address: arena, abi: art.abi, functionName: "setTemplate", args: [USDC, poolData, rehype],
}));

const routerAbi = parseAbi([
  "function addArena(address adapter) returns (uint256)",
  "function arenaCount() view returns (uint256)",
]);
const admin = await publicClient.readContract({
  address: ROUTER, abi: parseAbi(["function hasRole(bytes32,address) view returns (bool)"]), functionName: "hasRole",
  args: ["0x0000000000000000000000000000000000000000000000000000000000000000", account.address],
});
if (!admin) {
  const data = encodeFunctionData({ abi: routerAbi, functionName: "addArena", args: [arena] });
  const suffix = Attribution.toDataSuffix({ codes: [config.builderCode] }).slice(2);
  console.log(`register it from the LaunchRouter admin:\ncast send ${ROUTER} ${data}${suffix} --account bellwar-deployer --rpc-url https://sepolia.base.org`);
  process.exit(0);
}
const { result: arenaId, request } = await publicClient.simulateContract({
  account, address: ROUTER, abi: routerAbi, functionName: "addArena", args: [arena],
});
await confirm("LaunchRouter.addArena", await wallet.writeContract(request));
deployments.arenas[String(arenaId)] = "DopplerArena (Feel.cash)";
writeFileSync(deploymentsPath, JSON.stringify(deployments, null, 2) + "\n");
console.log(`arena ${arenaId} = DopplerArena ${arena} (ETH $${ethUsd.toFixed(0)}, curve shift ${shift})`);
