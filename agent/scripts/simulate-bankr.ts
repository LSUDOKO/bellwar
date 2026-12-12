// Proves a Bankr launch (BankrLaunchFactory, Base mainnet) through BankrArena without spending anything: deploys the
// arena inside eth_simulateV1, hands it the winners' USDC and launches on an open launchpad with a same-tx dev buy.
// Then reads the coin's creator fee bucket back from Bankr's fee ledger.
// Usage: [AMOUNT_USDC=400] [PAD=20|own] node --import tsx scripts/simulate-bankr.ts [AAPLc|ANTc|NVDAc|TSLAc|USDC]
//   AAPLc is a Bankr-listed (Chainlink-priced) quote: USDC -> AAPLc on Aerodrome, then the coin is quoted in AAPLc.
//   Unlisted stocks (ANTc...) and USDC launch quoted in USDC. PAD=own first registers Bellwar's own open pad.
import {
  decodeEventLog, decodeFunctionResult, encodeAbiParameters, encodePacked, keccak256, numberToHex, parseAbi, parseEther,
  type Abi, type Address, type Hex,
} from "viem";
import {
  STOCKS, USDC, arenaAddress, artifact, call, client, creator, deployCall, erc20, recipient, report, router,
  simulate, usdcBalance,
} from "./lib/simulate.ts";

const FACTORY = "0x8cdE4Edb9A51909eef93F102f5Ce1b950769792E" as Address;
const REGISTRY = "0x893Bfef8dD523e9cf28f91498eE305Cbeb37ac80" as Address;
const pick = process.argv[2] ?? "AAPLc";
const route = STOCKS[pick]; // undefined for USDC: no stock leg
const stock = route?.stock ?? STOCKS.AAPLc.stock;
const AMOUNT = BigInt(process.env.AMOUNT_USDC ?? 400) * 1_000_000n;
const ownPad = process.env.PAD === "own";
const treasury = "0x00000000000000000000000000000000b311ba13" as Address; // stands in for Bellwar's treasury

const art = artifact("BankrArena", process.env.FORGE_OUT);
const factoryAbi = parseAbi([
  "function hook() view returns (address)",
  "function ledger() view returns (address)",
  "function paused() view returns (bool)",
  "function launchGated() view returns (bool)",
]);
const registryAbi = parseAbi([
  "function registrationBondWei() view returns (uint256)",
  "function register(address,address[],uint256[],string) payable returns (uint64)",
]);
const ledgerAbi = parseAbi([
  "function beneficiariesOf(bytes32) view returns (address[])",
  "function getShares(bytes32,address) view returns (uint256)",
  "function creatorShareOf(bytes32,address) view returns (uint256)",
]);

const [hook, ledger, paused, gated, bond] = await Promise.all([
  client.readContract({ address: FACTORY, abi: factoryAbi, functionName: "hook" }),
  client.readContract({ address: FACTORY, abi: factoryAbi, functionName: "ledger" }),
  client.readContract({ address: FACTORY, abi: factoryAbi, functionName: "paused" }),
  client.readContract({ address: FACTORY, abi: factoryAbi, functionName: "launchGated" }),
  client.readContract({ address: REGISTRY, abi: registryAbi, functionName: "registrationBondWei" }),
]);
const regCall = call(REGISTRY, registryAbi as Abi, "register",
  ["0x0000000000000000000000000000000000000000", [treasury], [10n ** 17n], "ipfs://bellwar-pad"], bond);
const ethOverride = { [router]: { balance: numberToHex(parseEther("1")) } };
// The id a new pad gets: register it once in a throwaway simulation.
const pad = ownPad
  ? decodeFunctionResult({ abi: registryAbi, functionName: "register", data: (await simulate([regCall], ethOverride))[0].returnData })
  : 20n;
console.log(`Bankr factory paused=${paused} launchGated=${gated}; pad ${pad}${ownPad ? " (Bellwar's own, registered in the sim)" : ""}`);

const meme = { name: "Bankr Bull Run", symbol: "BBULL", uri: "ipfs://bellwar-bankr-sim", pairedStock: stock, creator };
const steps: { name: string; call: ReturnType<typeof call> }[] = [
  { name: "deploy", call: deployCall(art, [FACTORY, USDC, router, router, 20n, 2000]) },
];
if (ownPad) {
  steps.push(
    { name: "register pad", call: regCall },
    { name: "setLaunchpad", call: call(arenaAddress, art.abi, "setLaunchpad", [pad, 1000]) },
  );
}
if (route) steps.push({ name: "setRoute", call: call(arenaAddress, art.abi, "setRoute", [stock, { pool: route.pool, maxUsdc: 0n }]) });
steps.push({ name: "launch", call: { ...call(arenaAddress, art.abi, "launch", [meme, AMOUNT, recipient]), gas: numberToHex(30_000_000n) } });
const overrides = { ...usdcBalance(arenaAddress, AMOUNT), ...ethOverride };
const launchIdx = steps.length - 1;

// Pass 1: find the coin and its quote (the arena's Launched event). Pass 2: balances and the creator's fee bucket.
const first = await simulate(steps.map((s) => s.call), overrides);
if (first[launchIdx].status !== "0x1") report(steps.map((s) => s.name), first, () => false);
const logs = (first[launchIdx] as unknown as { logs: { address: Address; topics: [Hex, ...Hex[]]; data: Hex }[] }).logs;
const ev = logs.filter((l) => l.address.toLowerCase() === arenaAddress.toLowerCase())
  .map((l) => { try { return decodeEventLog({ abi: art.abi, ...l }); } catch { return undefined; } })
  .find((e) => e?.eventName === "Launched")!.args as unknown as { coin: Address; quote: Address; coins: bigint };
const { coin, quote } = ev;

// The v4 pool id: currencies sorted, Bankr's dynamic fee flag, spacing 200, the hook.
const [c0, c1] = coin.toLowerCase() < quote.toLowerCase() ? [coin, quote] : [quote, coin];
const poolId = keccak256(encodeAbiParameters(
  [{ type: "address" }, { type: "address" }, { type: "uint24" }, { type: "int24" }, { type: "address" }],
  [c0, c1, 0x800000, 200, hook],
));
const bucket = keccak256(encodePacked(["bytes32", "string"], [poolId, "creator"]));

const reads = [
  { name: "coins to WarRoom", call: call(coin, erc20, "balanceOf", [recipient]) },
  { name: "arena USDC left", call: call(USDC, erc20, "balanceOf", [arenaAddress]) },
  { name: `arena ${route ? pick : "AAPLc"} left`, call: call(stock, erc20, "balanceOf", [arenaAddress]) },
  { name: "arena coins left", call: call(coin, erc20, "balanceOf", [arenaAddress]) },
  { name: "creator shares", call: call(ledger, ledgerAbi as Abi, "getShares", [bucket, creator]) },
  { name: "creator's own part", call: call(ledger, ledgerAbi as Abi, "creatorShareOf", [bucket, creator]) },
  { name: "beneficiaries", call: call(ledger, ledgerAbi as Abi, "beneficiariesOf", [bucket]) },
];
const all = [...steps, ...reads];
const out = await simulate(all.map((s) => s.call), overrides);
report(all.map((s) => s.name), out, (i) => i > launchIdx && i < all.length - 1);

const beneficiaries = decodeFunctionResult({ abi: ledgerAbi, functionName: "beneficiariesOf", data: out.at(-1)!.returnData });
console.log(`coin ${coin} quoted in ${quote === USDC ? "USDC" : pick}; ${ev.coins} coins for ${AMOUNT} USDC units`);
console.log(`pool ${poolId}; creator fee bucket ${bucket}`);
console.log(`creator bucket beneficiaries: ${beneficiaries.join(", ")} (creator ${creator})`);
console.log(`launch gasUsed ${BigInt(out[launchIdx].gasUsed)} vs WarRoom.launchGas 7000000`);
