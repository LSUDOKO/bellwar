import { Attribution } from "ox/erc8021";
import { createPublicClient, createWalletClient, http, parseAbi, type Address } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { clankerArenaAbi, launchRouterAbi, warRoomAbi } from "./abi.ts";
import { mineSalt } from "./clanker.ts";
import { config } from "./config.ts";
import type { Meme } from "./memes.ts";

const dataSuffix = config.builderCode ? Attribution.toDataSuffix({ codes: [config.builderCode] }) : undefined;

export const publicClient = createPublicClient({ chain: config.chain, transport: http(config.rpcUrl) });

function wallet() {
  if (!config.privateKey) throw new Error("AGENT_PRIVATE_KEY is not set");
  // Builder Code attribution on every agent transaction.
  return createWalletClient({
    account: privateKeyToAccount(config.privateKey),
    chain: config.chain,
    transport: http(config.rpcUrl),
    dataSuffix,
  });
}

const room = (address = config.warRoom) => {
  if (!address) throw new Error("WAR_ROOM is not set");
  return { address, abi: warRoomAbi } as const;
};

/** `uri` carries the meme's image link (when it has one) followed by its caption; the app splits them. */
export const memeUri = (m: Meme) => (m.image ? `${m.image} ${m.caption}` : m.caption).slice(0, 256);

export async function openWar(stock: Address, bell: string, memes: Meme[], creator: Address, minutes = config.warMinutes) {
  const w = wallet();
  const { request, result } = await publicClient.simulateContract({
    ...room(),
    account: w.account,
    functionName: "createWar",
    args: [
      stock,
      bell,
      BigInt(minutes * 60),
      config.arenaId,
      memes.map((m) => ({ name: m.name, symbol: m.symbol, uri: memeUri(m), creator })),
    ],
  });
  const hash = await w.writeContract(request);
  await publicClient.waitForTransactionReceipt({ hash });
  return { warId: result, hash };
}

/**
 * Gas for settle(): the contract's launch budget plus headroom. The Base Sepolia WarRoom predates `launchGas()`,
 * so a revert there falls back to a fixed 8M.
 */
export async function settleGas(address = config.warRoom, arenaId = 0) {
  const r = room(address);
  const launch = await publicClient.readContract({ ...r, functionName: "launchGas" }).catch(() => 5_000_000n);
  const floor = await publicClient.readContract({ ...r, functionName: "arenaLaunchGas", args: [BigInt(arenaId)] }).catch(() => 0n);
  return (floor > launch ? floor : launch) + 3_000_000n;
}

/** Settles every closed, unsettled war in the live WarRoom and in any legacy ones. Returns "room:id" labels. */
export async function settleDue(): Promise<string[]> {
  const out: string[] = [];
  for (const address of [config.warRoom, ...config.legacyWarRooms]) {
    if (!address) continue;
    const ids = await settleRoom(address);
    out.push(...ids.map((id) => (address === config.warRoom ? `${id}` : `v1:${id}`)));
  }
  return out;
}

async function settleRoom(address: Address): Promise<bigint[]> {
  const r = room(address);
  const count = await publicClient.readContract({ ...r, functionName: "warCount" });
  // Chain time, not wall time: settle() checks block.timestamp.
  const now = (await publicClient.getBlock()).timestamp;
  const settled: bigint[] = [];
  // ponytail: scans the latest 50 wars each run; an indexer replaces this past a few hundred wars.
  for (let id = count > 50n ? count - 50n : 0n; id < count; id++) {
    const w = await publicClient.readContract({ ...r, functionName: "getWar", args: [id] });
    if (w.settled || w.closesAt > now) continue;
    if (config.dryRun) {
      settled.push(id);
      continue;
    }
    try {
      await ensureClankerSalt(id, w, address);
      const wl = wallet();
      // Explicit limit: gas estimation would find the cheapest success, which is the refund path with a starved launch.
      const gas = await settleGas(address, w.arenaId);
      const hash = await wl.writeContract({ ...r, functionName: "settle", args: [id], account: wl.account, chain: config.chain, gas });
      await publicClient.waitForTransactionReceipt({ hash });
      settled.push(id);
    } catch (e) {
      // One stuck war (price guard, RPC hiccup) must not block the others; it is retried next run.
      console.error(`[settle] war ${id} not settled:`, e instanceof Error ? e.message.split("\n")[0] : e);
    }
  }
  return settled;
}

export const agentAddress = () => (config.privateKey ? privateKeyToAccount(config.privateKey).address : undefined);

/**
 * Clanker needs every token address to end in 0xcccc, so the winner's salt is mined here and registered on the
 * arena before settling (anyone may register; the arena checks it). Skipped for other arenas and unbacked wars.
 */
async function ensureClankerSalt(id: bigint, w: { arenaId: number; stock: Address; totalBacked: bigint }, address: Address) {
  if (w.totalBacked === 0n) return;
  const router = await publicClient.readContract({ ...room(address), functionName: "router" });
  const [adapter] = await publicClient.readContract({ address: router, abi: launchRouterAbi, functionName: "arenas", args: [BigInt(w.arenaId)] });
  const arena = { address: adapter, abi: clankerArenaAbi } as const;
  if ((await publicClient.readContract({ ...arena, functionName: "arenaName" })) !== "Clanker") return;

  const memes = await publicClient.readContract({ ...room(address), functionName: "getMemes", args: [id] });
  const m = memes.reduce((best, x) => (x.backed > best.backed ? x : best)); // same pick as WarRoom.settle
  const p = { name: m.name, symbol: m.symbol, uri: m.uri, pairedStock: w.stock, creator: m.creator };
  const hash = await publicClient.readContract({ ...arena, functionName: "initCodeHash", args: [p] });
  if ((await publicClient.readContract({ ...arena, functionName: "saltOf", args: [hash] })) !== `0x${"0".repeat(64)}`) return;

  const factory = await publicClient.readContract({ ...arena, functionName: "factory" });
  const deployer = await publicClient.readContract({ address: factory, abi: parseAbi(["function tokenDeployer() view returns (address)"]), functionName: "tokenDeployer" });
  const salt = mineSalt(hash, deployer, adapter);
  const wl = wallet();
  const tx = await wl.writeContract({ ...arena, functionName: "registerSalt", args: [p, salt], account: wl.account, chain: config.chain });
  await publicClient.waitForTransactionReceipt({ hash: tx });
  console.log(`[settle] war ${id}: registered Clanker salt for $${m.symbol}`);
}

/** On mainnet a war only opens on a stock the Clanker arena can launch into (it has a route). */
export async function canLaunch(stock: Address): Promise<boolean> {
  const router = await publicClient.readContract({ ...room(), functionName: "router" });
  const [adapter] = await publicClient.readContract({ address: router, abi: launchRouterAbi, functionName: "arenas", args: [BigInt(config.arenaId)] });
  const arena = { address: adapter, abi: clankerArenaAbi } as const;
  if ((await publicClient.readContract({ ...arena, functionName: "arenaName" })) !== "Clanker") return true;
  const [swapType] = await publicClient.readContract({ ...arena, functionName: "routes", args: [stock] });
  return swapType !== 0;
}
