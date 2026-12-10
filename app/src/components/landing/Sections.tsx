"use client";
import { Player } from "@remotion/player";
import { motion, useInView, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { EXPLAINER, WarExplainer } from "@/components/remotion/WarExplainer";
import { TIERS } from "@/lib/tiers";
import { ContractBar, Socials } from "./bits";

/** A sticker that slides in from one side as its section scrolls into view, then keeps drifting with the scroll. */
function ScrollSticker({ src, alt = "", from, className }: { src: string; alt?: string; from: "left" | "right"; className: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const dir = from === "left" ? -1 : 1;
  const x = useTransform(scrollYProgress, [0, 0.35, 1], [dir * 160, 0, dir * -30]);
  const rotate = useTransform(scrollYProgress, [0, 0.35, 1], [dir * 25, 0, dir * -8]);
  return (
    <motion.div ref={ref} className={className} style={{ x, rotate }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className="sticker w-full" />
    </motion.div>
  );
}

export function About() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const swing = useTransform(scrollYProgress, [0, 0.8, 1], [-30, -30, 10]);
  return (
    <section className="grid items-center gap-8 md:grid-cols-[1.2fr_1fr]">
      <div>
        <h2 className="heading text-5xl md:text-7xl">What is Bellwar?</h2>
        <div className="mt-6 max-w-xl space-y-4 text-lg leading-relaxed">
          <p>
            Bellwar is a meme war game on Base. When a tokenized stock like NVDAc or TSLAc makes a big move, our AI
            agent, the Bellringer, rings the bell and drafts four memes about it.
          </p>
          <p>
            You back the meme you like with USDC. When the war closes, the meme with the most backing launches as a
            real coin on Clanker, paired with the stock, and its backers share the coins. Back a losing meme and you get
            every cent back.
          </p>
        </div>
        <a href="#wars" className="btn-primary mt-6">Back a meme</a>
      </div>
      <div ref={ref} className="relative mx-auto aspect-square w-full max-w-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/stickers/arena-gong.webp" alt="" className="sticker absolute right-0 top-[10%] w-[52%]" />
        <motion.img
          src="/stickers/bellringer.webp"
          alt="The Bellringer swinging at the gong"
          className="sticker absolute bottom-0 left-0 w-[66%] origin-bottom-left"
          style={{ rotate: swing }}
        />
      </div>
    </section>
  );
}

const STEPS = [
  ["Get set up", "Connect a wallet on Base. On testnet, tap \"+ Test USDC\" in the top bar for 1,000 free test dollars."],
  ["Wait for the bell", "The Bellringer watches tokenized stocks around the clock. A big move opens a war with four AI-drafted memes."],
  ["Back a meme", "Put USDC behind the meme you think will win the crowd. You can back more than one, as often as you like."],
  ["Claim", "When the war closes, the winner launches on Clanker. Its backers claim the coin, everyone else claims a full refund."],
] as const;

export function HowToPlay() {
  const playerRef = useRef<HTMLDivElement>(null);
  const showPlayer = useInView(playerRef, { once: true, margin: "200px" });
  return (
    <section id="how" className="scroll-mt-28">
      <h2 className="heading text-center text-5xl md:text-7xl">How to play</h2>
      <div className="relative mt-10 grid gap-5 sm:grid-cols-2 lg:gap-x-56">
        {STEPS.map(([title, body], i) => (
          <motion.div
            key={title}
            className="card relative z-10 p-5"
            initial={{ opacity: 0, y: 40, rotate: i % 2 ? 2 : -2 }}
            whileInView={{ opacity: 1, y: 0, rotate: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ type: "spring", stiffness: 160, damping: 18, delay: (i % 2) * 0.1 }}
          >
            <h3 className="text-xl font-extrabold">{i + 1}. {title}</h3>
            <p className="mt-2 leading-relaxed text-mute">{body}</p>
          </motion.div>
        ))}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/stickers/coin-bull.webp"
          alt=""
          className="sticker bob pointer-events-none absolute left-1/2 top-1/2 hidden w-56 -translate-x-1/2 -translate-y-1/2 lg:block"
        />
      </div>

      <div className="card mt-10 overflow-hidden p-3">
        <div className="flex items-center justify-between px-2 pb-3">
          <h3 className="text-xl font-extrabold">Watch one war in 12 seconds</h3>
          <span className="chip bg-lime">Made with Remotion</span>
        </div>
        <div ref={playerRef} className="aspect-video overflow-hidden rounded-xl border-[3px] border-ink bg-lilac">
          {showPlayer && (
            <Player
              component={WarExplainer}
              durationInFrames={EXPLAINER.durationInFrames}
              fps={EXPLAINER.fps}
              compositionWidth={EXPLAINER.width}
              compositionHeight={EXPLAINER.height}
              style={{ width: "100%", height: "100%" }}
              autoPlay
              loop
              controls
              acknowledgeRemotionLicense
            />
          )}
        </div>
      </div>
    </section>
  );
}

const LABEL = [
  ["Fee to back a meme", "0%"],
  ["Refund if your meme loses", "100%"],
  ["Winning meme launches on", "Clanker, paired with the stock"],
  ["Trading fee on the new coin", "3%, at least 70% of it to the meme's creator"],
  ["Points per back", "+10, plus 1 per USDC (up to 110)"],
  ["Points for backing the winner", "+50"],
  ["Points for creating the winner", "+100"],
] as const;

export function Warnomics() {
  return (
    <section className="relative">
      <h2 className="heading text-center text-5xl md:text-7xl">Warnomics</h2>
      <div className="relative mx-auto mt-10 max-w-3xl">
        <ScrollSticker src="/stickers/arena-gong.webp" from="left" className="absolute -left-40 top-16 hidden w-44 xl:block" />
        <ScrollSticker src="/stickers/usdc-bag.webp" from="right" className="absolute -right-40 top-6 hidden w-40 xl:block" />
        <ScrollSticker src="/stickers/badge-refund.webp" from="right" className="absolute -right-36 bottom-0 hidden w-36 xl:block" />
        <div className="overflow-hidden rounded-2xl border-[3px] border-ink bg-white shadow-[7px_7px_0_var(--color-ink)]">
          <p className="bg-ink px-6 py-4 text-center font-extrabold text-lilac-pale">
            Welcome to Warnomics. Read the label before you back a meme.
          </p>
          <div className="px-6 py-4">
            <div className="flex justify-between border-b-[6px] border-ink pb-2 font-extrabold">
              <span>Serving size: one war</span>
              <span>Amount</span>
            </div>
            <dl>
              {LABEL.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-6 border-b-2 border-ink/20 py-2.5">
                  <dt>{k}</dt>
                  <dd className="text-right font-extrabold">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4">
              <ContractBar dark={false} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Badges() {
  const tiers = TIERS.slice(1);
  return (
    <section>
      <h2 className="heading text-center text-4xl md:text-6xl">Season badges</h2>
      <p className="mx-auto mt-3 max-w-xl text-center text-lg">
        Points are soulbound and onchain. Climb the season to earn a badge next to your name on the leaderboard.
      </p>
      <div className="mt-8 grid grid-cols-2 gap-5 md:grid-cols-4">
        {tiers.map((t, i) => (
          <motion.div
            key={t.name}
            className="card flex flex-col items-center p-5 text-center"
            initial={{ opacity: 0, scale: 0.7 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ type: "spring", stiffness: 200, damping: 14, delay: i * 0.08 }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={t.badge} alt="" className="sticker h-24 w-24 object-contain" />
            <span className="mt-3 text-lg font-extrabold">{t.name}</span>
            <span className="text-mute">{t.min.toLocaleString()} points</span>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

export function Closing() {
  return (
    <section className="relative overflow-hidden rounded-[28px] border-[3px] border-ink bg-[radial-gradient(120%_90%_at_50%_0%,#f4ecff_0%,#c9a2ff_55%,#8a4fe0_100%)] px-4 pb-6 pt-8 shadow-[7px_7px_0_var(--color-ink)]">
      <p className="bubble text-center text-[16vw] sm:text-[7rem] md:text-[9rem]">RING IT</p>
      <div className="relative mx-auto mt-2 flex max-w-3xl items-end justify-center">
        <ScrollSticker src="/stickers/bull-nvda.webp" from="left" className="w-[30%]" />
        <ScrollSticker src="/stickers/bellringer.webp" from="left" className="z-10 -mx-4 w-[36%]" />
        <ScrollSticker src="/stickers/rocket-tsla.webp" from="right" className="w-[34%]" />
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Socials />
        <a href="#wars" className="btn-primary">Back a meme</a>
      </div>
    </section>
  );
}
