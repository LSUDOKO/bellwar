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
