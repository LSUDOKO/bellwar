"use client";
import Link from "next/link";
import { useAccount, useReadContract, useReadContracts } from "wagmi";
import { seasonPointsAbi, warRoomAbi } from "@/lib/abi";
import { addresses } from "@/lib/env";
import { compact, usd } from "@/lib/format";
import { stockSymbol, useWars } from "@/lib/wars";

const TIERS = ["No tier yet", "Bell Hop", "Ringer", "War Chief", "Bellwarlord"];

export default function Me() {
  const { address } = useAccount();
  const { wars } = useWars(100);
  const { data: player } = useReadContract({
    address: addresses.points, abi: seasonPointsAbi, functionName: "players",
    args: address ? [address] : undefined, query: { enabled: !!address },
  });
  const { data: tier } = useReadContract({
    address: addresses.points, abi: seasonPointsAbi, functionName: "tierOf",
    args: address ? [address] : undefined, query: { enabled: !!address },
  });
  const room = { address: addresses.warRoom, abi: warRoomAbi } as const;
  const { data } = useReadContracts({
    contracts: address
      ? wars.flatMap((w) => [
          { ...room, functionName: "userTotal", args: [w.id, address] } as const,
          { ...room, functionName: "claimable", args: [w.id, address] } as const,
        ])
      : [],
    query: { enabled: !!address && wars.length > 0, refetchInterval: 10_000 },
  });

  if (!address) return <div className="card px-6 py-16 text-center text-mute">Connect a wallet to see your wars.</div>;

  const [points, streak, best] = (player ?? [0n, 0, 0]) as readonly [bigint, number, number, bigint];
  const mine = wars
    .map((w, i) => ({
      ...w,
      total: (data?.[i * 2]?.result as bigint | undefined) ?? 0n,
      claim: (data?.[i * 2 + 1]?.result as readonly [bigint, bigint] | undefined) ?? [0n, 0n],
    }))
    .filter((w) => w.total > 0n);

  return (
    <div className="space-y-8">
      <div className="grid gap-4 md:grid-cols-4">
        <Card k="Points" v={points.toString()} />
        <Card k="Tier" v={TIERS[Number(tier ?? 0)]} />
        <Card k="Streak" v={`${streak} 🔥`} />
        <Card k="Best streak" v={String(best)} />
      </div>
      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="border-b border-line text-left text-xs uppercase tracking-wider text-mute">
            <tr><th className="px-4 py-3">War</th><th className="px-4 py-3">Backed</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">To claim</th></tr>
          </thead>
          <tbody>
            {mine.length === 0 && (
              <tr><td colSpan={4} className="px-4 py-10 text-center text-mute">You haven&apos;t backed a meme yet. <Link className="text-base-2" href="/">Find a war</Link></td></tr>
            )}
            {mine.map((w) => (
              <tr key={w.id.toString()} className="border-b border-line/60">
                <td className="px-4 py-3"><Link className="hover:text-base-2" href={`/war/${w.id}`}><span className="font-mono text-mute">{stockSymbol(w.war.stock)}</span> {w.war.bell}</Link></td>
                <td className="px-4 py-3 font-mono">{usd(w.total)}</td>
                <td className="px-4 py-3">{w.war.settled ? (w.war.launched ? "Launched" : "Refunded") : "Open"}</td>
                <td className="px-4 py-3 text-right font-mono">
                  {w.claim[0] > 0n && <span className="text-bell">{compact(w.claim[0], 18)} coins </span>}
                  {w.claim[1] > 0n && <span>{usd(w.claim[1])}</span>}
                  {w.claim[0] === 0n && w.claim[1] === 0n && <span className="text-mute">—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Card({ k, v }: { k: string; v: string }) {
  return (
    <div className="card px-5 py-4">
      <div className="text-xs uppercase tracking-wider text-mute">{k}</div>
      <div className="mt-1 font-mono text-2xl font-semibold">{v}</div>
    </div>
  );
}
