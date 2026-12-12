"use client";
import { useReadContracts } from "wagmi";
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

const ZERO = "0x0000000000000000000000000000000000000000";

/** Live WarRoom first, then the legacy one. War keys are "12" in the live room and "v1-12" in the legacy one. */
export const rooms = [
  { address: addresses.warRoom, prefix: "" },
  ...(addresses.legacyWarRoom !== ZERO && addresses.legacyWarRoom.toLowerCase() !== addresses.warRoom.toLowerCase()
    ? [{ address: addresses.legacyWarRoom, prefix: "v1-" }]
    : []),
] as const;

export const warKey = (room: `0x${string}`, id: bigint) =>
  `${rooms.find((r) => r.address === room)?.prefix ?? ""}${id}`;

/** Parses a war key from a URL; undefined when it is not one. */
export function parseWarKey(key: string): { room: `0x${string}`; id: bigint } | undefined {
  const m = /^(v1-)?(\d+)$/.exec(key);
  const room = rooms.find((r) => r.prefix === (m?.[1] ?? ""));
  return m && room ? { room: room.address, id: BigInt(m[2]) } : undefined;
}

export type WarEntry = { room: `0x${string}`; id: bigint; key: string; war: War; memes: Meme[] };

/** Latest `limit` wars per room, live room first, newest first, with their memes. */
export function useWars(limit = 24) {
  const counts = useReadContracts({
    contracts: rooms.map((r) => ({ address: r.address, abi: warRoomAbi, functionName: "warCount" }) as const),
    query: { refetchInterval: 8_000 },
  });
  const refs = rooms.flatMap((r, ri) => {
    const n = Number((counts.data?.[ri]?.result as bigint | undefined) ?? 0n);
    return Array.from({ length: Math.min(n, limit) }, (_, i) => ({ room: r.address, id: BigInt(n - 1 - i) }));
  });
  const { data, isLoading, refetch } = useReadContracts({
    contracts: refs.flatMap(({ room, id }) => [
      { address: room, abi: warRoomAbi, functionName: "getWar", args: [id] } as const,
      { address: room, abi: warRoomAbi, functionName: "getMemes", args: [id] } as const,
    ]),
    query: { enabled: refs.length > 0, refetchInterval: 8_000 },
  });
  const wars = refs
    .map(({ room, id }, i) => {
      const w = data?.[i * 2]?.result as War | undefined;
      const m = data?.[i * 2 + 1]?.result as readonly Meme[] | undefined;
      return w && m ? { room, id, key: warKey(room, id), war: w, memes: [...m] } : undefined;
    })
    .filter((x): x is WarEntry => !!x);
  return { wars, count: refs.length, isLoading: counts.isLoading || isLoading, refetch };
}

export function useWar(room: `0x${string}`, id: bigint) {
  const { data, isLoading, refetch } = useReadContracts({
    contracts: [
      { address: room, abi: warRoomAbi, functionName: "getWar", args: [id] },
      { address: room, abi: warRoomAbi, functionName: "getMemes", args: [id] },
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
