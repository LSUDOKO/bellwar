"use client";
import { useReadContracts } from "wagmi";
import { warRoomAbi } from "@/lib/abi";
import { usd } from "@/lib/format";
import { rooms } from "@/lib/wars";

/** Totals across the live and legacy WarRooms. ponytail: a wallet that backed in both rooms counts twice. */
export function useStats() {
  const { data } = useReadContracts({
    contracts: rooms.map((r) => ({ address: r.address, abi: warRoomAbi, functionName: "stats" }) as const),
    query: { refetchInterval: 10_000 },
  });
  const parts = (data ?? []).map((d) => d.result as readonly bigint[] | undefined).filter((x) => !!x);
  if (parts.length === 0) return { wars: undefined, backed: undefined, launched: undefined, backers: undefined };
  const sum = (i: number) => parts.reduce((a, p) => a + p[i], 0n);
  return { wars: sum(0), backed: sum(1), launched: sum(2), backers: sum(3) };
}

export function StatsStrip() {
  const s = useStats();
  const items = [
    ["Wars Fought", s.wars?.toString()],
    ["USDC Backed", usd(s.backed, 0)],
    ["Coins Launched", s.launched?.toString()],
    ["Backers", s.backers?.toString()],
  ];
  return (
    <div className="grid grid-cols-2 gap-5 px-1 md:grid-cols-4">
      {items.map(([k, v]) => (
        <div key={k} className="card card-plain px-5 py-5 text-center">
          <div className="font-display text-4xl leading-none sm:text-5xl">{v ?? "—"}</div>
          <div className="mt-2 text-lg text-mute">{k}</div>
        </div>
      ))}
    </div>
  );
}
