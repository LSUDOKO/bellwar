"use client";
import { useAccount, useReadContract } from "wagmi";
import { seasonPointsAbi } from "@/lib/abi";
import { addresses } from "@/lib/env";
import { short } from "@/lib/format";

const TIERS = ["—", "Bell Hop", "Ringer", "War Chief", "Bellwarlord"];
const tierOf = (p: number) => (p >= 10_000 ? 4 : p >= 2_000 ? 3 : p >= 500 ? 2 : p >= 100 ? 1 : 0);

export default function Leaderboard() {
  const { address } = useAccount();
  const { data, isLoading } = useReadContract({
    address: addresses.points,
    abi: seasonPointsAbi,
    functionName: "page",
    args: [0n, 500n],
    query: { refetchInterval: 15_000 },
  });
  const [users = [], points = [], streaks = []] = (data ?? []) as readonly [readonly string[], readonly bigint[], readonly bigint[]];
  // ponytail: sorts the first 500 players client-side; index events offchain past that.
  const rows = users
    .map((u, i) => ({ u, p: Number(points[i]), s: Number(streaks[i]) }))
    .sort((a, b) => b.p - a.p);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Season 1 leaderboard</h1>
        <p className="mt-2 text-mute">
          Soulbound points onchain. Back memes (+10, +1 per USDC), win (+50), create a winner (+100), settle (+5),
          and keep a daily streak for up to +50 a day.
        </p>
      </div>
      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="border-b border-line text-left text-xs uppercase tracking-wider text-mute">
            <tr>
              <th className="px-4 py-3">#</th>
              <th className="px-4 py-3">Player</th>
              <th className="px-4 py-3">Tier</th>
              <th className="px-4 py-3 text-right">Streak</th>
              <th className="px-4 py-3 text-right">Points</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-mute">Loading…</td></tr>
            )}
            {!isLoading && rows.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-mute">No players yet. Back a meme to get on the board.</td></tr>
            )}
            {rows.map((r, i) => (
              <tr key={r.u} className={`border-b border-line/60 ${r.u.toLowerCase() === address?.toLowerCase() ? "bg-base/10" : ""}`}>
                <td className="px-4 py-3 font-mono text-mute">{i + 1}</td>
                <td className="px-4 py-3 font-mono">{short(r.u)}</td>
                <td className="px-4 py-3">{TIERS[tierOf(r.p)]}</td>
                <td className="px-4 py-3 text-right font-mono">{r.s}🔥</td>
                <td className="px-4 py-3 text-right font-mono font-semibold">{r.p.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
