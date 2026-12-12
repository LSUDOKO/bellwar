"use client";
import { useState } from "react";
import { Hero } from "@/components/landing/Hero";
import { About, Badges, Closing, HowToPlay, Title, Warnomics } from "@/components/landing/Sections";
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
    <div className="space-y-28">
      <Hero />
      <About />

      <section id="wars" className="scroll-mt-28 space-y-6">
        <Title text="WAR ROOM" sticker="/stickers/bull-nvda.webp" className="text-center" />
      <StatsStrip />

      <div>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xl">Pick A War, Then Pick A Meme.</p>
          <div className="flex gap-2">
            {tabs.map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={tab === t ? "btn-lime" : "btn-ghost"}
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
          <Empty text={tab === "Live" ? "No Bell Is Ringing Right Now. The Bellringer Watches The Market 24/7." : "Nothing Here Yet."} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((w) => (
              <WarCard key={w.key} warKey={w.key} war={w.war} memes={w.memes} now={now} />
            ))}
          </div>
        )}
      </div>
      </section>

      <HowToPlay />
      <Warnomics />
      <Badges />
      <Closing />
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/stickers/bellringer.webp" alt="" className="sticker bob h-28 w-auto" />
      <p className="max-w-md text-xl">{text}</p>
    </div>
  );
}
