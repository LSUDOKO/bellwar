"use client";
import { motion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef } from "react";
import { ContractBar, Socials } from "./bits";

type Sticker = { src: string; className: string; drift: [number, number]; spin: number; delay: number };

// Mascots stand in a line in front of the title, like the cast on a poster.
const CAST: Sticker[] = [
  { src: "/stickers/gladiator-aapl.webp", className: "left-[1%] bottom-2 w-[17%] hidden sm:block", drift: [-70, 30], spin: -8, delay: 0.35 },
  { src: "/stickers/bull-nvda.webp", className: "left-[2%] bottom-0 w-[32%] sm:left-[15%] sm:w-[20%]", drift: [-40, 10], spin: -4, delay: 0.2 },
  { src: "/stickers/rocket-tsla.webp", className: "right-[1%] bottom-1 w-[34%] sm:right-[13%] sm:w-[23%]", drift: [50, -20], spin: 6, delay: 0.25 },
  { src: "/stickers/coin-bull.webp", className: "right-[1%] bottom-2 w-[16%] hidden sm:block", drift: [70, 30], spin: 8, delay: 0.4 },
];

function CastMember({ s, progress }: { s: Sticker; progress: MotionValue<number> }) {
  const x = useTransform(progress, [0, 1], [0, s.drift[0]]);
  const y = useTransform(progress, [0, 1], [0, s.drift[1]]);
  const rotate = useTransform(progress, [0, 1], [0, s.spin]);
  return (
    <motion.div className={`absolute ${s.className}`} style={{ x, y, rotate }}>
      <motion.img
        src={s.src}
        alt=""
        className="sticker w-full"
        initial={{ y: 120, scale: 0.6, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 180, damping: 14, delay: s.delay }}
      />
    </motion.div>
  );
}

export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const titleY = useTransform(scrollYProgress, [0, 1], [0, -90]);
  const titleScale = useTransform(scrollYProgress, [0, 1], [1, 0.86]);
  const ringerY = useTransform(scrollYProgress, [0, 1], [0, -60]);
  const ringerRotate = useTransform(scrollYProgress, [0, 0.5, 1], [0, -10, 12]);

  return (
    <section ref={ref} className="overflow-hidden rounded-[28px] border-[3px] border-ink bg-grape shadow-[7px_7px_0_var(--color-ink)]">
      <div className="relative h-[290px] overflow-hidden rounded-b-[36px] border-b-[3px] border-ink bg-[radial-gradient(120%_90%_at_50%_0%,#f4ecff_0%,#c9a2ff_55%,#8a4fe0_100%)] sm:h-[460px] md:h-[520px]">
        <Swirls />
        <motion.h1
          className="bubble absolute inset-x-0 top-3 text-center text-[15.5vw] sm:text-[8.5rem] md:text-[11rem]"
          style={{ y: titleY, scale: titleScale }}
          initial={{ opacity: 0, y: -40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 120, damping: 16 }}
        >
          BELLWAR
        </motion.h1>
        {CAST.map((s) => (
          <CastMember key={s.src} s={s} progress={scrollYProgress} />
        ))}
        <motion.div className="absolute bottom-0 left-1/2 w-[46%] -translate-x-1/2 sm:w-[30%]" style={{ y: ringerY, rotate: ringerRotate }}>
          <motion.img
            src="/stickers/bellringer.webp"
            alt="The Bellringer, Bellwar's AI agent: a golden bell in a captain's hat and boxing gloves"
            className="sticker w-full"
            initial={{ y: 200, rotate: -20, opacity: 0 }}
            animate={{ y: 0, rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 150, damping: 11, delay: 0.5 }}
          />
        </motion.div>
      </div>

      <div className="space-y-4 px-4 py-5 text-lilac-pale sm:px-6">
        <p className="max-w-2xl text-lg font-extrabold leading-snug sm:text-xl">
          When a tokenized stock rings the bell, our AI drafts the memes. Back the one you like with USDC. The winner
          launches on Base, and everyone else gets their money back.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <ContractBar />
          <Socials />
          <a href="#wars" className="btn-primary">Back a meme</a>
        </div>
      </div>
    </section>
  );
}

/** Faint vine swirls behind the title. */
function Swirls() {
  return (
    <svg className="absolute inset-0 h-full w-full opacity-30" viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <g fill="none" stroke="#5b1bb5" strokeWidth="3" strokeLinecap="round">
        <path d="M40 420c60-90 140-60 150-140s-70-90-30-150 120-20 110 50" />
        <path d="M760 430c-60-90-140-60-150-140s70-90 30-150-120-20-110 50" />
        <path d="M300 470c20-50 80-40 90-90" />
        <path d="M500 470c-20-50-80-40-90-90" />
        <circle cx="160" cy="130" r="14" />
        <circle cx="640" cy="130" r="14" />
      </g>
      <g fill="#ffffff">
        <path d="M100 80l6 14 14 6-14 6-6 14-6-14-14-6 14-6z" />
        <path d="M700 60l5 12 12 5-12 5-5 12-5-12-12-5 12-5z" />
        <path d="M420 30l4 9 9 4-9 4-4 9-4-9-9-4 9-4z" />
      </g>
    </svg>
  );
}
