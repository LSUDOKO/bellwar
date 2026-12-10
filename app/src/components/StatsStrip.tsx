"use client";
import { useReadContract } from "wagmi";
import { warRoomAbi } from "@/lib/abi";
import { addresses } from "@/lib/env";
import { usd } from "@/lib/format";

export function useStats() {
  const { data } = useReadContract({
    address: addresses.warRoom,
    abi: warRoomAbi,
    functionName: "stats",
    query: { refetchInterval: 10_000 },
  });
  const [wars, backed, launched, backers] = (data ?? []) as readonly bigint[];
  return { wars, backed, launched, backers };
}

export function StatsStrip() {
  const s = useStats();
  const items = [
    ["Wars", s.wars?.toString()],
    ["USDC backed", usd(s.backed, 0)],
    ["Coins launched", s.launched?.toString()],
    ["Backers", s.backers?.toString()],
  ];
  return (
    <div className="grid grid-cols-2 gap-[3px] overflow-hidden rounded-2xl border-[3px] border-ink bg-ink shadow-[5px_5px_0_var(--color-ink)] md:grid-cols-4">
      {items.map(([k, v]) => (
        <div key={k} className="bg-panel px-5 py-4">
          <div className="text-xs uppercase tracking-wider text-mute">{k}</div>
          <div className="heading mt-1 text-3xl">{v ?? "—"}</div>
        </div>
      ))}
    </div>
  );
}
