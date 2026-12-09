"use client";
import { useState } from "react";
import { BellIcon } from "@/components/BellIcon";
import { StatsStrip } from "@/components/StatsStrip";
import { WarCard } from "@/components/WarCard";
import { useNow } from "@/hooks/useNow";
import { isConfigured } from "@/lib/env";
import { useWars } from "@/lib/wars";

const tabs = ["Live", "Settling", "Settled"] as const;

export default function Home() {
  const { wars, isLoading } = useWars(48);
  const now = useNow();
  const [tab, setTab] = useState<(typeof tabs)[number]>("Live");
  const sec = Math.floor(now / 1000);
  const filtered = wars.filter(({ war }) => {
    const closed = Number(war.closesAt) <= sec;
    if (tab === "Live") return !closed && !war.settled;
    if (tab === "Settling") return closed && !war.settled;
    return war.settled;
  });

  return (
    <div className="space-y-10">
      <section className="grid-bg relative overflow-hidden rounded-3xl border border-line px-6 py-14 md:px-12">
        <div className="max-w-2xl">
          <span className="chip text-bell">
            <BellIcon className="h-3.5 w-3.5" ringing /> Stocks Maxxing Season
          </span>
          <h1 className="mt-5 font-display text-4xl font-bold leading-tight tracking-tight md:text-6xl">
            The market rings the bell.<br />
            <span className="text-base-2">The memes go to war.</span>
          </h1>
          <p className="mt-5 text-lg text-mute">
            When a tokenized stock makes a move, our AI Bellringer drafts the memes. Back the one you believe in with
            USDC. The winner launches on Base, paired with the stock. Lose, and you get every cent back.
          </p>
          <div className="mt-8 flex flex-wrap gap-3 text-sm text-mute">
            {["1 · Bell rings", "2 · Back a meme", "3 · Winner launches", "4 · Claim coins or refund"].map((s) => (
              <span key={s} className="chip">{s}</span>
            ))}
          </div>
        </div>
      </section>

      <StatsStrip />

      <section>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold">War room</h2>
          <div className="flex gap-1 rounded-xl border border-line bg-panel p-1">
            {tabs.map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-lg px-3 py-1.5 text-sm ${tab === t ? "bg-panel-2 text-white" : "text-mute hover:text-white"}`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        {!isConfigured ? (
          <Empty text="Contracts are not configured. Set NEXT_PUBLIC_WAR_ROOM and friends in app/.env.local." />
        ) : isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="card h-72 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <Empty text={tab === "Live" ? "No bell is ringing right now. The Bellringer watches the market 24/7." : "Nothing here yet."} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((w) => (
              <WarCard key={w.id.toString()} {...w} now={now} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="card px-6 py-16 text-center text-mute">{text}</div>;
}
