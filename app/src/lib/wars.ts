"use client";
import { useReadContract, useReadContracts } from "wagmi";
import { warRoomAbi } from "./abi";
import { addresses, stocks } from "./env";

export type War = {
  stock: `0x${string}`;
  bell: string;
  opensAt: bigint;
  closesAt: bigint;
  arenaId: number;
  memeCount: number;
  settled: boolean;
  launched: boolean;
  winner: number;
  totalBacked: bigint;
  backers: bigint;
  coin: `0x${string}`;
  coinsBought: bigint;
};

export type Meme = {
  name: string;
  symbol: string;
  uri: string;
  creator: `0x${string}`;
  backed: bigint;
  backers: bigint;
};

export const stockSymbol = (address: string) =>
  stocks.find((s) => s.address.toLowerCase() === address.toLowerCase())?.symbol ?? "STOCK";

const room = { address: addresses.warRoom, abi: warRoomAbi } as const;

export function useWarCount() {
  return useReadContract({ ...room, functionName: "warCount", query: { refetchInterval: 8_000 } });
}

/** Latest `limit` wars, newest first, with their memes. */
export function useWars(limit = 24) {
  const { data: count, isLoading: countLoading } = useWarCount();
  const n = Number(count ?? 0n);
  const ids = Array.from({ length: Math.min(n, limit) }, (_, i) => BigInt(n - 1 - i));
  const { data, isLoading, refetch } = useReadContracts({
    contracts: ids.flatMap((id) => [
      { ...room, functionName: "getWar", args: [id] } as const,
      { ...room, functionName: "getMemes", args: [id] } as const,
    ]),
    query: { enabled: ids.length > 0, refetchInterval: 8_000 },
  });
  const wars = ids
    .map((id, i) => {
      const w = data?.[i * 2]?.result as War | undefined;
      const m = data?.[i * 2 + 1]?.result as readonly Meme[] | undefined;
      return w && m ? { id, war: w, memes: [...m] } : undefined;
    })
    .filter((x): x is { id: bigint; war: War; memes: Meme[] } => !!x);
  return { wars, count: n, isLoading: countLoading || isLoading, refetch };
}

export function useWar(id: bigint) {
  const { data, isLoading, refetch } = useReadContracts({
    contracts: [
      { ...room, functionName: "getWar", args: [id] },
      { ...room, functionName: "getMemes", args: [id] },
    ],
    query: { refetchInterval: 5_000 },
  });
  return {
    war: data?.[0]?.result as War | undefined,
    memes: (data?.[1]?.result as readonly Meme[] | undefined) ?? [],
    error: data?.[0]?.error,
    isLoading,
    refetch,
  };
}
