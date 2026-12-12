// Shared helpers for proving a launchpad adapter on real Base mainnet state with eth_simulateV1.
// Base's tokenized stocks (and B20 tokens) are system contracts that Foundry forks can't execute, so the adapters
// are deployed and launched inside a simulation against a real node instead. Nothing is sent or spent.
import { readFileSync } from "node:fs";
import {
  createPublicClient, encodeAbiParameters, encodeDeployData, encodeFunctionData, getContractAddress, http,
  keccak256, numberToHex, parseAbi, type Abi, type Address, type Hex,
} from "viem";
import { base } from "viem/chains";

export const RPC = process.env.MAINNET_RPC_URL ?? "https://mainnet.base.org";
export const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" as Address;
export const client = createPublicClient({ chain: base, transport: http(RPC) });
export const erc20 = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
]);

/** Tokenized stocks with a USDC pool on Aerodrome Slipstream (tick spacing 10), used for the USDC -> stock leg. */
export const STOCKS: Record<string, { stock: Address; pool: Address }> = {
  ANTc: { stock: "0xb20000000000000000000016e38FD364d271Ba28", pool: "0x599C4225FE90214795a0be228D20d7680f8CED15" },
  NVDAc: { stock: "0xb20000000000000000000078ee7ce2fE4908108C", pool: "0xF668e21993f0ACd7ab00BB1cFbAeD0df28A3C8EC" },
  AAPLc: { stock: "0xb200000000000000000000C2e324d24d7eEcd1fb", pool: "0xF5FCB9CDAFcE67d50AfEf298F88E709d2B946BA6" },
  TSLAc: { stock: "0xb2000000000000000000001e800a7f5189430cD0", pool: "0x7A33000372f3F028f074182CCb9d16cBEEfBF920" },
};

/** Stand-ins: the router deploys and funds the adapter, the recipient plays WarRoom. */
export const router = "0x00000000000000000000000000000000b311ba11" as Address;
export const recipient = "0x00000000000000000000000000000000b311ba12" as Address;
export const creator = "0x94aAcAc65c0fE1224A79a870f9d591e2B6Bcaae4" as Address;
/** Address the adapter gets when `router` deploys it as its first transaction in the simulation. */
export const arenaAddress = getContractAddress({ from: router, nonce: 0n });

export function artifact(name: string, outDir = process.env.FORGE_OUT ?? "out") {
  const path = new URL(`../../../contracts/${outDir}/${name}.sol/${name}.json`, import.meta.url);
  const a = JSON.parse(readFileSync(path, "utf8"));
  return { abi: a.abi as Abi, bytecode: a.bytecode.object as Hex };
}

export type Call = { from: Address; to?: Address; data: Hex; value?: Hex; gas?: Hex };

export const deployCall = (art: { abi: Abi; bytecode: Hex }, args: unknown[]): Call => ({
  from: router,
  data: encodeDeployData({ abi: art.abi, bytecode: art.bytecode, args }),
});

export const call = (to: Address, abi: Abi, functionName: string, args: unknown[] = [], value?: bigint): Call => ({
  from: router,
  to,
  data: encodeFunctionData({ abi, functionName, args }),
  ...(value ? { value: numberToHex(value) } : {}),
});

/** State override giving `holder` `amount` USDC (FiatToken keeps balances in mapping slot 9). */
export function usdcBalance(holder: Address, amount: bigint) {
  const slot = keccak256(encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [holder, 9n]));
  return { [USDC]: { stateDiff: { [slot]: numberToHex(amount, { size: 32 }) } } };
}

export type Result = { status: string; returnData: Hex; gasUsed: Hex; error?: unknown };

// One block per run: coin addresses can depend on the block, so every simulation in a run uses the same parent.
let pinned: Promise<string> | undefined;
const parentBlock = () => (pinned ??= client.getBlockNumber().then((n) => numberToHex(n)));

export async function simulate(calls: Call[], stateOverrides: Record<string, unknown> = {}): Promise<Result[]> {
  const block = await parentBlock();
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0", id: 1, method: "eth_simulateV1",
      params: [{ blockStateCalls: [{ stateOverrides, calls }], validation: false }, block],
    }),
  }).then((r) => r.json());
  if (res.error) throw new Error(JSON.stringify(res.error));
  return res.result[0].calls as Result[];
}

/** Prints one line per call and exits non-zero if any named step failed. */
export function report(names: string[], out: Result[], numeric: (i: number) => boolean) {
  let failed = false;
  out.forEach((c, i) => {
    const ok = c.status === "0x1";
    if (!ok) failed = true;
    const v = numeric(i) && ok ? BigInt(c.returnData).toString() : c.returnData.slice(0, 140);
    console.log(`${(names[i] ?? `call ${i}`).padEnd(20)} ${ok ? "ok  " : "FAIL"} gas ${BigInt(c.gasUsed)}  ${v}`,
      c.error ? JSON.stringify(c.error) : "");
  });
  if (failed) process.exit(1);
}
