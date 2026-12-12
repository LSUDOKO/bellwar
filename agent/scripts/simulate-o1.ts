// Proves a stock-paired o1 Exchange launch on real Base mainnet state without spending anything:
// deploys O1Arena inside eth_simulateV1, mines a salt for the 0x01 address suffix, registers it and launches.
// o1 tokens are B20 system tokens that Foundry forks can't execute, so this replaces a fork test.
// Usage: [AMOUNT_USDC=400] [FORGE_OUT=out] node --import tsx scripts/simulate-o1.ts [ANTc|NVDAc|AAPLc|TSLAc|USDC]
import { randomBytes } from "node:crypto";
import { bytesToHex, decodeFunctionResult, encodeAbiParameters, encodeFunctionData, keccak256, numberToHex, parseAbi, type Address, type Hex } from "viem";
import { STOCKS, USDC, arenaAddress as arena, artifact, call, creator, deployCall, erc20, recipient, report, router, simulate, usdcBalance } from "./lib/simulate.ts";

const FACTORY = "0x1176122eb77AD6a2339322Cda7C4D7ea9BfA63dC" as Address;
const B20 = "0xB20f000000000000000000000000000000000000" as Address;
const b20Abi = parseAbi(["function getB20Address(uint8,address,bytes32) view returns (address)"]);
const o1Abi = parseAbi([
  "function creatorRights(address) view returns ((address originalCreator,address currentCreator,address pendingCreator,address creatorFeeRecipient,bytes32 poolId,bool metadataEditable))",
]);

const pick = process.argv[2] ?? "ANTc";
const usdcQuote = pick === "USDC";
const { stock, pool } = usdcQuote ? STOCKS.ANTc : STOCKS[pick];
const AMOUNT = BigInt(process.env.AMOUNT_USDC ?? 400) * 1_000_000n;
const art = artifact("O1Arena");
const meme = { name: "Constitutional Pump", symbol: "CONSTPUMP", uri: "ANT up and it asked permission first", pairedStock: stock, creator };

// Mine: the B20 address is a precompile function of keccak256(abi.encode(arena, salt)), so ask the precompile
// for a batch of 256 candidates per eth_simulateV1 until one ends in 0x01 (1 in 256 on average).
async function mineSalt(): Promise<{ salt: Hex; coin: Address }> {
  for (let round = 0; round < 20; round++) {
    const salts = Array.from({ length: 256 }, () => bytesToHex(randomBytes(32)));
    const out = await simulate(salts.map((s) => {
      const scoped = keccak256(encodeAbiParameters([{ type: "address" }, { type: "bytes32" }], [arena, s]));
      return { from: router, to: B20, data: encodeFunctionData({ abi: b20Abi, functionName: "getB20Address", args: [0, FACTORY, scoped] }) };
    }));
    const i = out.findIndex((c) => c.status === "0x1" && c.returnData.endsWith("01"));
    if (i >= 0) return { salt: salts[i], coin: decodeFunctionResult({ abi: b20Abi, functionName: "getB20Address", data: out[i].returnData }) as Address };
  }
  throw new Error("no salt found in 5120 tries");
}

const { salt, coin } = await mineSalt();
console.log(`${pick}: arena ${arena}, salt ${salt}, coin ${coin}`);

const route = usdcQuote
  ? { swapType: 255, pool: "0x0000000000000000000000000000000000000000", fee: 0, tickSpacing: 0, maxUsdc: 0n }
  : { swapType: 4, pool, fee: 0, tickSpacing: 10, maxUsdc: BigInt(process.env.MAX_USDC ?? 0) * 1_000_000n };
const out = await simulate([
  deployCall(art, [FACTORY, USDC, router, router]),
  call(arena, art.abi, "setRoute", [stock, route]),
  call(arena, art.abi, "registerSalt", [meme, salt]),
  { ...call(arena, art.abi, "launch", [meme, AMOUNT, recipient]), gas: numberToHex(15_000_000) },
  call(coin, erc20, "balanceOf", [recipient]),
  call(USDC, erc20, "balanceOf", [arena]),
  call(stock, erc20, "balanceOf", [arena]),
  call(coin, erc20, "balanceOf", [arena]),
  { from: router, to: FACTORY, data: encodeFunctionData({ abi: o1Abi, functionName: "creatorRights", args: [coin] }) },
], {
  ...usdcBalance(arena, AMOUNT),
  [arena]: { balance: numberToHex(10n ** 16n) }, // 0.01 ETH prefunded for o1's native launch fee
});
const names = ["deploy", "setRoute", "registerSalt", "launch", "coins to WarRoom", "arena USDC left", `arena ${usdcQuote ? "ANTc" : pick} left`, "arena coins left", "creatorRights"];
report(names, out, (i) => i >= 4 && i <= 7);
const r = decodeFunctionResult({ abi: o1Abi, functionName: "creatorRights", data: out[8].returnData });
console.log(`creator fee recipient ${r.creatorFeeRecipient} (meme creator ${creator}), pending creator ${r.pendingCreator}`);
