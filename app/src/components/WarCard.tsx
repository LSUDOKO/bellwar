"use client";
import Link from "next/link";
import type { Meme, War } from "@/lib/wars";
import { stockSymbol } from "@/lib/wars";
import { memeImage, timeLeft, usd } from "@/lib/format";
import { BellIcon } from "./BellIcon";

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

export function WarCard({ id, war, memes, now }: { id: bigint; war: War; memes: Meme[]; now: number }) {
  const sym = stockSymbol(war.stock);
  const lead = memes.reduce((b, m, i) => (m.backed > memes[b].backed ? i : b), 0);
  const total = war.totalBacked;
  return (
    <Link href={`/war/${id}`} className="card group block overflow-hidden transition hover:-translate-y-0.5 hover:border-base">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <span className="flex items-center gap-2 font-mono text-sm">
          <BellIcon className="h-4 w-4 text-bell" ringing={!war.settled} /> {sym}
        </span>
        <WarStatus war={war} now={now} />
      </div>
      <div className="p-4">
        <p className="line-clamp-2 min-h-12 font-display text-lg font-semibold leading-snug">{war.bell}</p>
        <div className="mt-4 grid grid-cols-4 gap-2">
          {memes.map((m, i) => (
            <div key={i} className={`relative aspect-square overflow-hidden rounded-lg border ${i === lead && total > 0n ? "border-bell" : "border-line"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={memeImage(m, sym)} alt={m.name} className="h-full w-full object-cover" loading="lazy" />
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="text-mute">{Number(war.backers)} backers</span>
          <span className="font-mono font-semibold text-bull">{usd(total)}</span>
        </div>
      </div>
    </Link>
  );
}
