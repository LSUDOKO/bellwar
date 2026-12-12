"use client";
import { useReadContract } from "wagmi";
import { StatsStrip } from "@/components/StatsStrip";
import { launchRouterAbi, seasonPointsAbi } from "@/lib/abi";
import { addresses, builderCode, chain, explorer, stocks } from "@/lib/env";
import { short } from "@/lib/format";

export default function Stats() {
  const { data: players } = useReadContract({ address: addresses.points, abi: seasonPointsAbi, functionName: "rosterLength" });
  const { data: totalPoints } = useReadContract({ address: addresses.points, abi: seasonPointsAbi, functionName: "totalPoints" });
  const { data: arenas } = useReadContract({ address: addresses.router, abi: launchRouterAbi, functionName: "arenaCount" });

  const contracts = [
    ["WarRoom", addresses.warRoom],
    ["WarRoom v1 (earlier wars)", addresses.legacyWarRoom],
    ["LaunchRouter", addresses.router],
    ["SeasonPoints", addresses.points],
    ["USDC", addresses.usdc],
  ] as const;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="heading text-[clamp(2.4rem,7vw,4.5rem)]">Onchain stats</h1>
        <p className="mt-2 text-mute">Every number here is read live from the contracts on {chain.name}, summed over both WarRooms. Nothing is offchain.</p>
      </div>
      <StatsStrip />
      <div className="grid gap-4 md:grid-cols-3">
        <Card k="Players" v={players?.toString()} />
        <Card k="Points issued" v={totalPoints?.toString()} />
        <Card k="Launch arenas" v={arenas?.toString()} />
      </div>
      <div className="card p-5">
        <h2 className="text-2xl">Contracts</h2>
        <ul className="mt-3 space-y-2 font-mono text-sm">
          {contracts.map(([k, a]) => (
            <li key={k} className="flex justify-between">
              <span className="text-mute">{k}</span>
              <a className="hover:underline" href={`${explorer}/address/${a}`} target="_blank" rel="noreferrer">{short(a)} ↗</a>
            </li>
          ))}
          <li className="flex justify-between">
            <span className="text-mute">Builder Code (ERC-8021)</span>
            <span>{builderCode || "not set"}</span>
          </li>
        </ul>
      </div>
      {stocks.length > 0 && (
        <div className="card p-5">
          <h2 className="text-2xl">Stocks in play</h2>
          <p className="mt-1 text-mute">Wars open on these tokenized stocks when the Bellringer sees a big move.</p>
          <ul className="mt-3 grid gap-2 font-mono text-sm sm:grid-cols-2">
            {stocks.map((s) => (
              <li key={s.address} className="flex justify-between gap-3">
                <span>{s.symbol}</span>
                <a className="hover:underline" href={`${explorer}/address/${s.address}`} target="_blank" rel="noreferrer">{short(s.address)} ↗</a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Card({ k, v }: { k: string; v?: string }) {
  return (
    <div className="card px-5 py-4">
      <div className="text-mute">{k}</div>
      <div className="mt-1 font-display text-4xl leading-none sm:text-5xl">{v ?? "—"}</div>
    </div>
  );
}
