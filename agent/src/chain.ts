import { Attribution } from "ox/erc8021";
import { createPublicClient, createWalletClient, http, type Address } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { warRoomAbi } from "./abi.ts";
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

const room = () => {
  if (!config.warRoom) throw new Error("WAR_ROOM is not set");
  return { address: config.warRoom, abi: warRoomAbi } as const;
};

export async function openWar(stock: Address, bell: string, memes: Meme[], creator: Address) {
  const w = wallet();
  const { request, result } = await publicClient.simulateContract({
    ...room(),
    account: w.account,
    functionName: "createWar",
    args: [
      stock,
      bell,
      BigInt(config.warMinutes * 60),
      config.arenaId,
      memes.map((m) => ({ name: m.name, symbol: m.symbol, uri: m.caption, creator })),
    ],
  });
  const hash = await w.writeContract(request);
  await publicClient.waitForTransactionReceipt({ hash });
  return { warId: result, hash };
}

/** Settles every war that has closed but not been settled yet. Returns settled war ids. */
export async function settleDue(): Promise<bigint[]> {
  const r = room();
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
    const wl = wallet();
    const hash = await wl.writeContract({ ...r, functionName: "settle", args: [id], account: wl.account, chain: config.chain });
    await publicClient.waitForTransactionReceipt({ hash });
    settled.push(id);
  }
  return settled;
}

export const agentAddress = () => (config.privateKey ? privateKeyToAccount(config.privateKey).address : undefined);
