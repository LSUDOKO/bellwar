"use client";
import Link from "next/link";
import type { Meme, War } from "@/lib/wars";
import { stockSymbol } from "@/lib/wars";
import { memeImage, timeLeft, usd } from "@/lib/format";
import { mascot } from "@/lib/stickers";

export function WarStatus({ war, now }: { war: War; now: number }) {
  const t = timeLeft(war.closesAt, now);
  if (war.settled)
    return <span className="chip text-mute">{war.launched ? "Launched" : "Refunded"}</span>;
  if (t.done) return <span className="chip text-bell">Ready to settle</span>;
  return (
    <span className="chip text-bull">
      <span className="live-dot h-1.5 w-1.5 rounded-full bg-bull" /> {t.label}
    </span>
  );
}

export function WarCard({ warKey, war, memes, now }: { warKey: string; war: War; memes: Meme[]; now: number }) {
  const sym = stockSymbol(war.stock);
  const lead = memes.reduce((b, m, i) => (m.backed > memes[b].backed ? i : b), 0);
  const total = war.totalBacked;
  return (
    <Link
      href={`/war/${warKey}`}
      className="card card-plain group relative block overflow-hidden transition-transform hover:-translate-y-1"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={mascot(sym)} alt="" className="sticker pointer-events-none absolute -right-3 top-10 h-24 w-24 rotate-6 object-contain opacity-90 transition-transform group-hover:rotate-0 group-hover:scale-110" />
      <div className="flex items-center justify-between bg-ink px-4 py-3 text-white">
        <span className="font-display text-xl">{sym}</span>
        <WarStatus war={war} now={now} />
      </div>
      <div className="p-4">
        <p className="line-clamp-2 min-h-14 pr-16 text-lg leading-snug">{war.bell}</p>
        <div className="mt-4 grid grid-cols-4 gap-2">
          {memes.map((m, i) => (
            <div key={i} className={`relative aspect-square overflow-hidden rounded-lg border-2 ${i === lead && total > 0n ? "border-lime ring-2 ring-ink" : "border-ink"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={memeImage(m, sym)} alt={m.name} className="h-full w-full object-cover" loading="lazy" />
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="text-mute">{Number(war.backers)} Backers</span>
          <span className="rounded-md border-2 border-ink bg-lime px-2.5 py-0.5 font-display text-lg">{usd(total)}</span>
        </div>
      </div>
    </Link>
  );
}
