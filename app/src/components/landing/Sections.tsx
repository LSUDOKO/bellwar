"use client";
import { Player } from "@remotion/player";
import { motion, useInView, useScroll, useTransform } from "motion/react";
import { Fragment, useRef } from "react";
import { EXPLAINER, WarExplainer } from "@/components/remotion/WarExplainer";
import { TIERS } from "@/lib/tiers";
import { CAST, Poster } from "./Hero";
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

/**
 * Huge black section title. The first O becomes a sticker; every other O gets
 * four little dots in its counter, like buttons on a shirt.
 */
export function Title({ text, sticker, className = "", as: As = "h2" }: { text: string; sticker?: string; className?: string; as?: "h1" | "h2" }) {
  let swapped = false;
  return (
    <As className={`heading text-[clamp(2.6rem,9vw,6.2rem)] ${className}`} aria-label={text}>
      {[...text].map((c, i) => {
        if (c === "O" && sticker && !swapped) {
          swapped = true;
          return (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={sticker} alt="" aria-hidden className="sticker mx-[0.02em] inline-block h-[0.82em] w-[0.82em] -translate-y-[0.06em] rotate-[-8deg] object-contain align-baseline" />
          );
        }
        if (c === "O")
          return (
            <span key={i} aria-hidden className="relative inline-block">
              O
              <span className="absolute left-1/2 top-[52%] grid -translate-x-1/2 -translate-y-1/2 grid-cols-2 gap-[0.05em]">
                {[0, 1, 2, 3].map((d) => (
                  <span key={d} className="block h-[0.07em] w-[0.07em] rounded-full bg-ink" />
                ))}
              </span>
            </span>
          );
        return (
          <Fragment key={i}>
            <span aria-hidden>{c}</span>
          </Fragment>
        );
      })}
    </As>
  );
}

export function About() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const swing = useTransform(scrollYProgress, [0, 0.8, 1], [-30, -30, 10]);
  return (
    <section className="grid items-center gap-8 md:grid-cols-[1fr_1.15fr]">
      <div ref={ref} className="relative order-2 mx-auto aspect-square w-full max-w-sm md:order-1">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/stickers/arena-gong.webp" alt="" className="sticker absolute right-0 top-[8%] w-[54%]" />
        <motion.img
          src="/stickers/bellringer.webp"
          alt="The Bellringer swinging at the gong"
          className="sticker absolute bottom-0 left-0 w-[68%] origin-bottom-left"
          style={{ rotate: swing }}
        />
      </div>
      <div className="order-1 md:order-2">
        <Title text="WHAT IS BELLWAR?" />
        <div className="mt-6 max-w-xl space-y-4 text-lg leading-relaxed sm:text-xl">
          <p>
            Bellwar Is A Meme War Game On Base. When A Tokenized Stock Like NVDAc Or TSLAc Makes A Big Move, Our AI
            Agent, The Bellringer, Rings The Bell And Drafts Four Memes About It.
          </p>
          <p>
            You Back The Meme You Like With USDC. The Meme With The Most Backing Launches As A Real Coin On Clanker,
            Paired With The Stock, And Its Backers Share The Coins. Back A Losing Meme And You Get Every Cent Back.
          </p>
        </div>
        <a href="#wars" className="btn-primary mt-7">Back A Meme</a>
      </div>
    </section>
  );
}

const STEPS = [
  ["Get Set Up", "Connect A Wallet On Base. On Testnet, Tap \"+ Test USDC\" In The Top Bar For 1,000 Free Test Dollars."],
  ["Wait For The Bell", "The Bellringer Watches Tokenized Stocks Around The Clock. A Big Move Opens A War With Four AI-Drafted Memes."],
  ["Back A Meme", "Put USDC Behind The Meme You Think Will Win The Crowd. Back More Than One, As Often As You Like."],
  ["Claim", "When The War Closes, The Winner Launches On Clanker. Its Backers Claim The Coin, Everyone Else Claims A Full Refund."],
] as const;

export function HowToPlay() {
  const playerRef = useRef<HTMLDivElement>(null);
  const showPlayer = useInView(playerRef, { once: true, margin: "200px" });
  return (
    <section id="how" className="band bleed scroll-mt-28 pb-20 pt-14">
      <Title text="HOW TO PLAY" sticker="/stickers/coin-bull.webp" className="text-center" />
      <div className="relative mt-12 grid gap-7 px-2 sm:grid-cols-2 lg:gap-x-64 lg:gap-y-10">
        {STEPS.map(([title, body], i) => (
          <motion.div
            key={title}
            className="card relative z-10 px-6 py-6 text-center"
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ type: "spring", stiffness: 160, damping: 18, delay: (i % 2) * 0.1 }}
          >
            <h3 className="text-2xl">{i + 1}. {title}</h3>
            <p className="mt-3 leading-relaxed text-mute">{body}</p>
          </motion.div>
        ))}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/stickers/bellringer.webp"
          alt=""
          className="sticker bob pointer-events-none absolute left-1/2 top-1/2 hidden w-60 -translate-x-1/2 -translate-y-1/2 lg:block"
        />
      </div>

      <div className="card card-plain mx-2 mt-14 overflow-hidden p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-2 pb-3">
          <h3 className="text-2xl">Watch One War In 12 Seconds</h3>
          <span className="chip bg-lime">Made With Remotion</span>
        </div>
        <div ref={playerRef} className="aspect-video overflow-hidden rounded-lg border-2 border-ink bg-page">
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
  ["Fee To Back A Meme", "0%"],
  ["Refund If Your Meme Loses", "100%"],
  ["Winner Launches On", "Clanker"],
  ["Creator Share Of Trading Fees", "70%+"],
  ["Points Per Back", "+10"],
  ["Points For Backing The Winner", "+50"],
  ["Points For Creating The Winner", "+100"],
] as const;

const CHAMFER = "polygon(28px 0, 100% 0, 100% calc(100% - 28px), calc(100% - 28px) 100%, 0 100%, 0 28px)";

export function Warnomics() {
  return (
    <section className="relative">
      <Title text="WARNOMICS" sticker="/stickers/usdc-bag.webp" className="text-center" />
      <div className="relative mx-auto mt-12 max-w-4xl">
        <ScrollSticker src="/stickers/arena-gong.webp" from="left" className="absolute -left-44 top-24 hidden w-44 xl:block" />
        <ScrollSticker src="/stickers/gladiator-aapl.webp" from="right" className="absolute -right-48 bottom-0 hidden w-48 xl:block" />
        {/* offset back plate */}
        <div className="absolute inset-0 translate-x-3 translate-y-3 bg-ink" style={{ clipPath: CHAMFER }} />
        <div className="relative bg-ink p-[3px]" style={{ clipPath: CHAMFER }}>
          <div className="bg-lav" style={{ clipPath: CHAMFER }}>
            <p className="bg-ink px-8 py-5 text-center text-lg leading-relaxed text-white sm:text-xl">
              Welcome To Warnomics. Read The Label Before You Back A Meme.
            </p>
            <div className="grid md:grid-cols-[1fr_230px]">
              <div className="px-6 py-4 sm:px-8">
                <div className="flex items-end justify-between border-b-[6px] border-ink pb-2 text-lg">
                  <span>Serving Size: One War</span>
                  <span>Amount</span>
                </div>
                <dl>
                  {LABEL.map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between gap-6 border-b-2 border-ink py-2.5">
                      <dt className="text-lg">{k}</dt>
                      <dd className="font-display text-2xl sm:text-3xl">{v}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-3 text-sm text-mute">Points: +10 Per Back Plus 1 Per USDC, Up To 110. Coin Fee 3%.</p>
              </div>
              <div className="grid place-items-center border-t-2 border-ink p-6 md:border-l-2 md:border-t-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/stickers/coin-bull.webp" alt="" className="sticker bob w-40 md:w-full" />
              </div>
            </div>
            <div className="border-t-2 border-ink px-6 py-4 sm:px-8">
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
    <section className="band bleed pb-20 pt-14">
      <Title text="SEASON BADGES" className="text-center" />
      <p className="mx-auto mt-4 max-w-xl text-center text-lg sm:text-xl">
        Points Are Soulbound And Onchain. Climb The Season To Earn A Badge Next To Your Name On The Leaderboard.
      </p>
      <div className="mt-10 grid grid-cols-2 gap-6 px-2 md:grid-cols-4">
        {tiers.map((t, i) => (
          <motion.div
            key={t.name}
            className="card flex flex-col items-center px-4 py-6 text-center"
            initial={{ opacity: 0, scale: 0.7 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ type: "spring", stiffness: 200, damping: 14, delay: i * 0.08 }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={t.badge} alt="" className="sticker h-28 w-28 object-contain" />
            <span className="mt-3 text-xl">{t.name}</span>
            <span className="font-display text-2xl">{t.min.toLocaleString()}</span>
            <span className="text-sm text-mute">Points</span>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

export function Closing() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  return (
    <section ref={ref} className="rounded-[24px] border-2 border-ink bg-hero px-3 pb-6 pt-3 shadow-[0_8px_0_rgb(40_0_70/0.35)] sm:px-5">
      <Poster title="RING IT" as="p" cast={CAST} progress={scrollYProgress}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/stickers/bellringer.webp" alt="" className="sticker absolute bottom-0 left-1/2 w-[42%] -translate-x-1/2 sm:w-[28%]" />
      </Poster>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Socials />
        <a href="#wars" className="btn-primary">Back A Meme</a>
      </div>
    </section>
  );
}
