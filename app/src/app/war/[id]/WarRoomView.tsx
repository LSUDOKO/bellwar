"use client";
import Link from "next/link";
import { createContext, useContext, useState } from "react";
import { formatUnits, parseUnits } from "viem";
import { useAccount, useReadContract, useReadContracts } from "wagmi";
import { mockUsdcAbi, warRoomAbi } from "@/lib/abi";
import { addresses, explorer } from "@/lib/env";
import { compact, memeCaption, memeImage, short, timeLeft, usd } from "@/lib/format";
import { parseWarKey, stockSymbol, useWar, type Meme } from "@/lib/wars";
import { useBellwarTx, type Call } from "@/hooks/useBellwarTx";
import { useNow } from "@/hooks/useNow";
import { WarStatus } from "@/components/WarCard";
import { mascot } from "@/lib/stickers";

/** The WarRoom this war lives in (the live one, or the legacy one for "v1-" wars). */
const RoomCtx = createContext<`0x${string}`>(addresses.warRoom);
const useRoom = () => {
  const address = useContext(RoomCtx);
  return { address, abi: warRoomAbi } as const;
};

export function WarRoomView({ warKey }: { warKey: string }) {
  const ref = parseWarKey(warKey);
  if (!ref) return <p className="text-mute">Unknown war.</p>;
  return (
    <RoomCtx.Provider value={ref.room}>
      <WarRoomBody id={ref.id} />
    </RoomCtx.Provider>
  );
}

function WarRoomBody({ id }: { id: bigint }) {
  const room = useRoom();
  const { war, memes, isLoading, error, refetch } = useWar(room.address, id);
  const { address } = useAccount();
  const now = useNow();
  const [pick, setPick] = useState(0);

  const mine = useReadContracts({
    contracts: address
      ? [
          { ...room, functionName: "getBacking", args: [id, address] },
          { ...room, functionName: "claimable", args: [id, address] },
          { ...room, functionName: "claimed", args: [id, address] },
          { address: addresses.usdc, abi: mockUsdcAbi, functionName: "balanceOf", args: [address] },
          { address: addresses.usdc, abi: mockUsdcAbi, functionName: "allowance", args: [address, room.address] },
        ]
      : [],
    query: { enabled: !!address, refetchInterval: 6_000 },
  });
  const myBacking = (mine.data?.[0]?.result as readonly bigint[] | undefined) ?? [];
  const [claimCoins, claimRefund] = (mine.data?.[1]?.result as readonly [bigint, bigint] | undefined) ?? [0n, 0n];
  const claimed = mine.data?.[2]?.result as boolean | undefined;
  const balance = mine.data?.[3]?.result as bigint | undefined;
  const allowance = (mine.data?.[4]?.result as bigint | undefined) ?? 0n;

  const refresh = () => {
    refetch();
    mine.refetch();
  };

  if (isLoading) return <div className="card h-96 animate-pulse" />;
  if (error || !war) return <p className="text-mute">War #{id.toString()} was not found.</p>;

  const sym = stockSymbol(war.stock);
  const t = timeLeft(war.closesAt, now);
  const open = !t.done && !war.settled;
  const total = war.totalBacked;

  return (
    <div className="space-y-8">
      <Link href="/" className="text-sm text-mute hover:text-grape">← All wars</Link>

      <section className="card card-plain relative overflow-hidden p-6 md:p-8">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={mascot(sym)} alt="" className="sticker bob pointer-events-none absolute -bottom-4 right-4 hidden w-40 md:block" />
        <div className="flex flex-wrap items-center gap-3">
          <span className="chip bg-ink font-display text-white">{sym}</span>
          <WarStatus war={war} now={now} />
          <span className="chip text-mute">War #{id.toString()}</span>
        </div>
        <h1 className="mt-4 max-w-3xl font-display text-3xl leading-tight md:pr-44 md:text-5xl">{war.bell}</h1>
        <div className="mt-6 grid grid-cols-3 gap-4 text-sm">
          <Stat k={open ? "Closes in" : "Closed"} v={open ? t.label : new Date(Number(war.closesAt) * 1000).toLocaleString()} />
          <Stat k="Total backed" v={usd(total)} />
          <Stat k="Backers" v={war.backers.toString()} />
        </div>
      </section>

      {war.settled && <Result war={war} memes={memes} />}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <section className="grid gap-4 sm:grid-cols-2">
          {memes.map((m, i) => (
            <MemeTile
              key={i}
              m={m}
              sym={sym}
              share={total > 0n ? Number((m.backed * 10_000n) / total) / 100 : 0}
              mine={myBacking[i] ?? 0n}
              selected={open && pick === i}
              winner={war.settled && war.launched && war.winner === i}
              onClick={() => open && setPick(i)}
            />
          ))}
        </section>

        <aside className="space-y-4">
          {open && (
            <BackPanel
              id={id}
              meme={memes[pick]}
              memeIdx={pick}
              balance={balance}
              allowance={allowance}
              onDone={refresh}
            />
          )}
          {open && memes.length < 4 && <SubmitPanel id={id} allowance={allowance} onDone={refresh} />}
          {!open && !war.settled && <SettlePanel id={id} onDone={refresh} />}
          {war.settled && address && (
            <ClaimPanel id={id} coins={claimCoins} refund={claimRefund} claimed={!!claimed} coin={war.coin} onDone={refresh} />
          )}
          <SharePanel bell={war.bell} sym={sym} memes={memes} total={total} />
        </aside>
      </div>
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <div className="text-mute">{k}</div>
      <div className="mt-1 font-display text-2xl">{v}</div>
    </div>
  );
}

function MemeTile(p: { m: Meme; sym: string; share: number; mine: bigint; selected: boolean; winner: boolean; onClick: () => void }) {
  const caption = memeCaption(p.m);
  return (
    <button
      onClick={p.onClick}
      className={`card card-plain overflow-hidden text-left transition-transform hover:-translate-y-1 ${p.selected ? "ring-4 ring-lime" : ""} ${p.winner ? "ring-4 ring-gold" : ""}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={memeImage(p.m, p.sym)} alt={p.m.name} className="aspect-square w-full object-cover" />
      <div className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-xl">{p.m.name}</div>
            <div className="font-mono text-xs text-mute">${p.m.symbol} · by {short(p.m.creator)}</div>
          </div>
          {p.winner && <span className="chip text-bell">Winner</span>}
        </div>
        {caption && <p className="text-sm text-mute">{caption}</p>}
        <div className="h-3 overflow-hidden rounded-full border-2 border-ink bg-white">
          <div className="h-full bg-lime" style={{ width: `${p.share}%` }} />
        </div>
        <div className="flex justify-between font-mono text-xs">
          <span className="text-mute">{p.share.toFixed(1)}% · {p.m.backers.toString()} backers</span>
          <span>{usd(p.m.backed)}</span>
        </div>
        {p.mine > 0n && <div className="text-xs text-bull">You backed {usd(p.mine)}</div>}
      </div>
    </button>
  );
}

function approveIfNeeded(spender: `0x${string}`, allowance: bigint, amount: bigint): Call[] {
  return allowance >= amount
    ? []
    : [{ to: addresses.usdc, abi: mockUsdcAbi, functionName: "approve", args: [spender, amount] }];
}

function BackPanel(p: { id: bigint; meme?: Meme; memeIdx: number; balance?: bigint; allowance: bigint; onDone: () => void }) {
  const room = useRoom();
  const [amount, setAmount] = useState("10");
  const tx = useBellwarTx({ onSuccess: p.onDone });
  const { isConnected } = useAccount();
  let units = 0n;
  try {
    units = parseUnits(amount || "0", 6);
  } catch {}
  const tooLow = units < 1_000_000n;
  const tooHigh = p.balance !== undefined && units > p.balance;

  return (
    <div className="card p-5">
      <h3 className="text-2xl">Back {p.meme ? <span className="underline">${p.meme.symbol}</span> : "a meme"}</h3>
      <p className="mt-1 text-xs text-mute">Pick a meme on the left. If it loses, your USDC comes back in full.</p>
      <div className="mt-4 flex items-center rounded-xl border-2 border-ink bg-white px-3">
        <span className="text-mute">$</span>
        <input
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
          className="w-full bg-transparent px-2 py-3 font-mono text-lg outline-none"
          aria-label="USDC amount"
        />
        <span className="text-xs text-mute">USDC</span>
      </div>
      <div className="mt-2 flex gap-2">
        {["5", "10", "25", "100"].map((v) => (
          <button key={v} className="chip hover:border-mute" onClick={() => setAmount(v)}>${v}</button>
        ))}
        {p.balance !== undefined && (
          <button className="chip hover:border-mute" onClick={() => setAmount(formatUnits(p.balance!, 6))}>Max</button>
        )}
      </div>
      <button
        className="btn-primary mt-4 w-full"
        disabled={!isConnected || tx.isPending || tooLow || tooHigh}
        onClick={() =>
          tx.send([
            ...approveIfNeeded(room.address, p.allowance, units),
            { to: room.address, abi: warRoomAbi, functionName: "back", args: [p.id, BigInt(p.memeIdx), units] },
          ])
        }
      >
        {!isConnected ? "Connect to back" : tx.isPending ? "Confirming…" : tooHigh ? "Not enough USDC" : tooLow ? "Minimum $1" : `Back with ${usd(units)}`}
      </button>
      {tx.error && <p className="mt-2 text-xs text-bear">{tx.error}</p>}
    </div>
  );
}

function SubmitPanel(p: { id: bigint; allowance: bigint; onDone: () => void }) {
  const room = useRoom();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", symbol: "", uri: "" });
  const { data: stake } = useReadContract({ ...room, functionName: "submitStake" });
  const tx = useBellwarTx({
    onSuccess: () => {
      setOpen(false);
      setF({ name: "", symbol: "", uri: "" });
      p.onDone();
    },
  });
  const valid = f.name.length > 0 && f.name.length <= 32 && /^[A-Z0-9]{1,10}$/.test(f.symbol) && f.uri.length <= 256;
  const s = (stake as bigint | undefined) ?? 5_000_000n;

  if (!open)
    return (
      <button className="btn-ghost w-full" onClick={() => setOpen(true)}>
        + Enter your own meme ({usd(s, 0)} stake)
      </button>
    );
  return (
    <div className="card space-y-3 p-5">
      <h3 className="text-2xl">Enter your meme</h3>
      <input className="w-full rounded-xl border-2 border-ink bg-white px-3 py-2.5 text-sm outline-none" placeholder="Name (max 32)" maxLength={32}
        value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <input className="w-full rounded-xl border-2 border-ink bg-white px-3 py-2.5 font-mono text-sm uppercase outline-none" placeholder="TICKER" maxLength={10}
        value={f.symbol} onChange={(e) => setF({ ...f, symbol: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })} />
      <textarea className="w-full rounded-xl border-2 border-ink bg-white px-3 py-2.5 text-sm outline-none" rows={3} maxLength={256}
        placeholder="Caption, or an https:// / ipfs:// image link" value={f.uri} onChange={(e) => setF({ ...f, uri: e.target.value })} />
      <p className="text-xs text-mute">Your {usd(s, 0)} stake backs your meme. You get it back if it loses. Creators of winners get 1% of supply.</p>
      <div className="flex gap-2">
        <button
          className="btn-bell flex-1"
          disabled={!valid || tx.isPending}
          onClick={() =>
            tx.send([
              ...approveIfNeeded(room.address, p.allowance, s),
              { to: room.address, abi: warRoomAbi, functionName: "submitMeme", args: [p.id, f.name, f.symbol, f.uri] },
            ])
          }
        >
          {tx.isPending ? "Submitting…" : "Submit meme"}
        </button>
        <button className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
      </div>
      {tx.error && <p className="text-xs text-bear">{tx.error}</p>}
    </div>
  );
}

function SettlePanel({ id, onDone }: { id: bigint; onDone: () => void }) {
  const room = useRoom();
  const tx = useBellwarTx({ onSuccess: onDone });
  const { isConnected } = useAccount();
  return (
    <div className="card p-5">
      <h3 className="text-2xl">The bell has stopped</h3>
      <p className="mt-1 text-sm text-mute">Anyone can settle. The most-backed meme launches and you earn keeper points.</p>
      <button className="btn-bell mt-4 w-full" disabled={!isConnected || tx.isPending}
        onClick={() => tx.send([{ to: room.address, abi: warRoomAbi, functionName: "settle", args: [id] }])}>
        {tx.isPending ? "Settling…" : "Settle & launch winner"}
      </button>
      {tx.error && <p className="mt-2 text-xs text-bear">{tx.error}</p>}
    </div>
  );
}

function ClaimPanel(p: { id: bigint; coins: bigint; refund: bigint; claimed: boolean; coin: string; onDone: () => void }) {
  const room = useRoom();
  const tx = useBellwarTx({ onSuccess: p.onDone });
  const nothing = p.coins === 0n && p.refund === 0n;
  return (
    <div className="card p-5">
      <h3 className="text-2xl">Your result</h3>
      {p.claimed ? (
        <p className="mt-2 text-sm text-bull">Claimed. GG.</p>
      ) : nothing ? (
        <p className="mt-2 text-sm text-mute">You didn&apos;t back this war.</p>
      ) : (
        <>
          <div className="mt-3 space-y-1 font-mono text-sm">
            {p.coins > 0n && <div className="flex justify-between"><span className="text-mute">Coins</span><span className="text-bell">{compact(p.coins, 18)}</span></div>}
            {p.refund > 0n && <div className="flex justify-between"><span className="text-mute">Refund</span><span>{usd(p.refund)}</span></div>}
          </div>
          <button className="btn-primary mt-4 w-full" disabled={tx.isPending}
            onClick={() => tx.send([{ to: room.address, abi: warRoomAbi, functionName: "claim", args: [p.id] }])}>
            {tx.isPending ? "Claiming…" : "Claim"}
          </button>
          {tx.error && <p className="mt-2 text-xs text-bear">{tx.error}</p>}
        </>
      )}
    </div>
  );
}

function Result({ war, memes }: { war: { launched: boolean; winner: number; coin: string; coinsBought: bigint }; memes: readonly Meme[] }) {
  const w = memes[war.winner];
  if (!war.launched)
    return <div className="card p-5 text-lg">This war closed without a launch. Every backer can claim a full refund.</div>;
  return (
    <div className="card card-plain flex flex-wrap items-center justify-between gap-4 bg-lime p-5">
      <div>
        <div className="text-lg">Winner Launched</div>
        <div className="mt-1 font-display text-3xl">{w?.name} <span className="text-lg">${w?.symbol}</span></div>
      </div>
      <a className="btn-ghost font-mono text-xs" href={`${explorer}/token/${war.coin}`} target="_blank" rel="noreferrer">
        {short(war.coin)} ↗
      </a>
    </div>
  );
}

function SharePanel({ bell, sym, memes, total }: { bell: string; sym: string; memes: readonly Meme[]; total: bigint }) {
  const url = typeof window !== "undefined" ? `${window.location.origin}${window.location.pathname}` : "";
  const text = `Market bell: ${bell}\n\nThe memes are at war on @base. Pick a side:`;
  return (
    <div className="grid gap-2">
      <a
        className="btn-ghost w-full"
        target="_blank"
        rel="noreferrer"
        href={`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`}
      >
        Share this war on X
      </a>
      <button className="btn-ghost w-full" onClick={() => downloadCard({ bell, sym, memes, total, url })}>
        Download share card
      </button>
    </div>
  );
}

/** Draws a 1200x630 result card (the X/Farcaster image size) for this war and downloads it as a PNG. */
function downloadCard(c: { bell: string; sym: string; memes: readonly Meme[]; total: bigint; url: string }) {
  const cv = document.createElement("canvas");
  cv.width = 1200;
  cv.height = 630;
  const g = cv.getContext("2d")!;
  const css = getComputedStyle(document.body);
  const display = css.getPropertyValue("--font-coiny") || "system-ui";
  const body = css.fontFamily || "system-ui";
  g.fillStyle = "#b959e9";
  g.fillRect(0, 0, 1200, 630);
  g.fillStyle = "#000";
  g.fillRect(0, 0, 1200, 110);
  g.fillStyle = "#6ce736";
  g.font = `64px ${display}`;
  g.fillText("BELLWAR", 48, 78);
  g.fillStyle = "#fff";
  g.font = `40px ${display}`;
  g.textAlign = "right";
  g.fillText(c.sym, 1152, 74);
  g.textAlign = "left";
  g.fillStyle = "#000";
  g.font = `38px ${body}`;
  const words = c.bell.split(" ");
  let line = "";
  let y = 180;
  for (const w of words) {
    if (g.measureText(line + w).width > 1100 && line) {
      g.fillText(line, 48, y);
      line = "";
      y += 48;
      if (y > 228) break;
    }
    line += w + " ";
  }
  if (y <= 228) g.fillText(line, 48, y);
  const lead = c.memes.reduce((b, m, i) => (m.backed > c.memes[b].backed ? i : b), 0);
  c.memes.forEach((m, i) => {
    const top = 270 + i * 66;
    const share = c.total > 0n ? Number((m.backed * 1000n) / c.total) / 10 : 0;
    g.fillStyle = i === lead && c.total > 0n ? "#6ce736" : "#e2c6f8";
    g.fillRect(48, top, 1104, 54);
    g.strokeStyle = "#000";
    g.lineWidth = 4;
    g.strokeRect(48, top, 1104, 54);
    g.fillStyle = "#000";
    g.font = `30px ${body}`;
    g.fillText(`$${m.symbol}  ${m.name}`.slice(0, 48), 68, top + 37);
    g.textAlign = "right";
    g.fillText(`${usd(m.backed)}  ${share.toFixed(1)}%`, 1132, top + 37);
    g.textAlign = "left";
  });
  g.font = `26px ${body}`;
  g.fillText(`Back a meme with USDC on Base: ${c.url}`.slice(0, 80), 48, 600);
  const a = document.createElement("a");
  a.download = `bellwar-${c.sym}.png`;
  a.href = cv.toDataURL("image/png");
  a.click();
}
