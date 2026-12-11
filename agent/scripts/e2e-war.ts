/**
 * End-to-end testnet check with the agent wallet: open a short war, faucet USDC, back a meme, wait,
 * settle (launches the winner), claim. One run = one test; do not use it to pad usage numbers.
 * Run: doppler run -- npx tsx scripts/e2e-war.ts [minutes=6]
 */
import { Attribution } from "ox/erc8021";
import { createWalletClient, formatUnits, http, parseAbi, parseUnits } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { warRoomAbi } from "../src/abi.ts";
import { openWar, publicClient, settleGas } from "../src/chain.ts";
import { config } from "../src/config.ts";
import { imageUrl } from "../src/images.ts";

const minutes = Number(process.argv[2] ?? 6);
const USDC = (process.env.USDC ?? "0x8800b191b65E2d40C4b5521F3d1C74B2301a4A48") as `0x${string}`;
const usdcAbi = parseAbi([
  "function faucet()",
  "function approve(address,uint256) returns (bool)",
  "function balanceOf(address) view returns (uint256)",
]);
const log = (...a: unknown[]) => console.log(new Date().toISOString(), ...a);

const account = privateKeyToAccount(config.privateKey!);
const w = createWalletClient({
  account,
  chain: config.chain,
  transport: http(config.rpcUrl),
  dataSuffix: Attribution.toDataSuffix({ codes: [config.builderCode] }),
});
const room = { address: config.warRoom!, abi: warRoomAbi } as const;
const send = async (p: Parameters<typeof w.writeContract>[0], what: string) => {
  const hash = await w.writeContract(p);
  await publicClient.waitForTransactionReceipt({ hash });
  log(`${what}: ${hash}`);
  return hash;
};

const { warId } = await openWar(
  config.stockMap.NVDAc,
  `NVDA: end-to-end test war (${minutes} min). Back, settle, launch, claim.`,
  [
    { name: "Test Launch", symbol: "TESTLNCH", caption: "This one launches if the pipes work.", image: imageUrl("rocket") },
    { name: "Test Refund", symbol: "TESTRFND", caption: "Nobody backs this one. That is the test.", image: imageUrl("cash-stack") },
  ],
  account.address,
  minutes,
);
log(`opened war #${warId}`);

const amount = parseUnits("5", 6);
if ((await publicClient.readContract({ address: USDC, abi: usdcAbi, functionName: "balanceOf", args: [account.address] })) < amount)
  await send({ address: USDC, abi: usdcAbi, functionName: "faucet", account, chain: config.chain }, "faucet");
await send({ address: USDC, abi: usdcAbi, functionName: "approve", args: [config.warRoom!, amount], account, chain: config.chain }, "approve");
await send({ ...room, functionName: "back", args: [warId, 0n, amount], account, chain: config.chain }, "back 5 USDC on $TESTLNCH");

const war = await publicClient.readContract({ ...room, functionName: "getWar", args: [warId] });
for (;;) {
  const now = (await publicClient.getBlock()).timestamp;
  if (now > war.closesAt) break;
  log(`waiting ${Number(war.closesAt - now)}s for close`);
  await new Promise((r) => setTimeout(r, Math.min(60, Number(war.closesAt - now) + 5) * 1000));
}

// The watch loop may settle it first; either way is fine.
if (!(await publicClient.readContract({ ...room, functionName: "getWar", args: [warId] })).settled) {
  const gas = await settleGas();
  await send({ ...room, functionName: "settle", args: [warId], account, chain: config.chain, gas }, "settle");
}
const settled = await publicClient.readContract({ ...room, functionName: "getWar", args: [warId] });
log("war after settle:", settled);

const [coins, refund] = await publicClient.readContract({ ...room, functionName: "claimable", args: [warId, account.address] });
log(`claimable: ${formatUnits(coins, 18)} coins, ${formatUnits(refund, 6)} USDC refund`);
await send({ ...room, functionName: "claim", args: [warId], account, chain: config.chain }, "claim");
log(`done: war #${warId} -> ${config.chain.blockExplorers?.default.url}/address/${config.warRoom}`);
