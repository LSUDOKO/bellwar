"use client";
import { motion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef } from "react";
import { ContractBar, Socials } from "./bits";

type Sticker = { src: string; className: string; drift: [number, number]; spin: number; delay: number };

// The cast stands in a line in front of the giant name, like the reference poster.
export const CAST: Sticker[] = [
  { src: "/stickers/gladiator-aapl.webp", className: "left-[0%] bottom-0 w-[18%] hidden sm:block", drift: [-70, 30], spin: -8, delay: 0.35 },
  { src: "/stickers/bull-nvda.webp", className: "left-[1%] bottom-0 w-[33%] sm:left-[15%] sm:w-[21%]", drift: [-40, 10], spin: -4, delay: 0.2 },
  { src: "/stickers/rocket-tsla.webp", className: "right-[0%] bottom-0 w-[34%] sm:right-[14%] sm:w-[22%]", drift: [50, -20], spin: 6, delay: 0.25 },
  { src: "/stickers/coin-bull.webp", className: "right-[0%] bottom-1 w-[16%] hidden sm:block", drift: [70, 30], spin: 8, delay: 0.4 },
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
        initial={{ y: 140, scale: 0.6, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 180, damping: 14, delay: s.delay }}
      />
    </motion.div>
  );
}

/** Giant gradient letters, one span each so every letter gets its own gloss. */
export function Mega({ text, className = "" }: { text: string; className?: string }) {
  return (
    <span className={`mega ${className}`} aria-label={text}>
      {[...text].map((c, i) => (
        <span key={i} aria-hidden>
          {c === " " ? "\u00a0" : c}
        </span>
      ))}
    </span>
  );
}

/** The framed poster: dark purple frame, a pale stage, the name bursting out of its top edge, the cast in front. */
export function Poster({ title = "BELLWAR", as = "h1", children, cast, progress }: { title?: string; as?: "h1" | "p"; children?: React.ReactNode; cast: Sticker[]; progress: MotionValue<number> }) {
  const Title = as === "h1" ? motion.h1 : motion.p;
  const titleY = useTransform(progress, [0, 1], [0, -70]);
  const titleScale = useTransform(progress, [0, 1], [1, 0.9]);
  return (
    <div className="relative mt-[clamp(1.8rem,7.5vw,5.6rem)] h-[clamp(250px,58vw,500px)]">
      <div className="absolute inset-0 overflow-hidden rounded-[18px] border-2 border-ink bg-[linear-gradient(180deg,#dcb0ff_0%,#c9a6e8_48%,#e9dbf7_100%)]">
        <Swirls />
      </div>
      <Title
        className="absolute inset-x-0 top-0 z-10 -translate-y-[34%] text-center text-[clamp(3.2rem,14.2vw,11.5rem)]"
        style={{ y: titleY, scale: titleScale }}
        initial={{ opacity: 0, y: -40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 120, damping: 16 }}
      >
        <Mega text={title} />
      </Title>
      <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-[18px]">
        {cast.map((s) => (
          <CastMember key={s.src} s={s} progress={progress} />
        ))}
        {children}
      </div>
    </div>
  );
}

export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const ringerY = useTransform(scrollYProgress, [0, 1], [0, -50]);
  const ringerRotate = useTransform(scrollYProgress, [0, 0.5, 1], [0, -8, 10]);

  return (
    <section ref={ref} className="rounded-[24px] border-2 border-ink bg-hero px-3 pb-5 pt-3 shadow-[0_8px_0_rgb(40_0_70/0.35)] sm:px-5">
      <Poster cast={CAST} progress={scrollYProgress}>
        <motion.div className="absolute bottom-0 left-1/2 w-[44%] -translate-x-1/2 sm:w-[29%]" style={{ y: ringerY, rotate: ringerRotate }}>
          <motion.img
            src="/stickers/bellringer.webp"
            alt="The Bellringer, Bellwar's AI agent"
            className="sticker w-full"
            initial={{ y: 200, rotate: -20, opacity: 0 }}
            animate={{ y: 0, rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 150, damping: 11, delay: 0.5 }}
          />
        </motion.div>
      </Poster>

      <div className="mt-5 space-y-4 px-1 text-white">
        <p className="max-w-3xl text-lg leading-relaxed sm:text-xl">
          When A Tokenized Stock Rings The Bell, Our AI Drafts The Memes. Back The One You Like With USDC. The Winner
          Launches On Base, And Everyone Else Gets Their Money Back.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <ContractBar />
          <Socials />
          <a href="#wars" className="btn-primary">Back A Meme</a>
        </div>
      </div>
    </section>
  );
}

/** Faint floral swirls on the stage. */
function Swirls() {
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <g fill="none" stroke="#f4e9ff" strokeWidth="4" strokeLinecap="round" opacity=".3">
        <path d="M30 430c60-90 140-60 150-140s-70-90-30-150 120-20 110 50" />
        <path d="M770 430c-60-90-140-60-150-140s70-90 30-150-120-20-110 50" />
        <path d="M290 490c20-60 90-50 100-110" />
        <path d="M510 490c-20-60-90-50-100-110" />
        <circle cx="160" cy="140" r="16" />
        <circle cx="640" cy="140" r="16" />
        <circle cx="400" cy="300" r="40" />
      </g>
      <g fill="#ffffff" opacity=".7">
        <path d="M96 76l7 16 16 7-16 7-7 16-7-16-16-7 16-7z" />
        <path d="M704 64l6 13 13 6-13 6-6 13-6-13-13-6 13-6z" />
        <path d="M560 250l4 9 9 4-9 4-4 9-4-9-9-4 9-4z" />
        <path d="M240 260l4 9 9 4-9 4-4 9-4-9-9-4 9-4z" />
      </g>
    </svg>
  );
}
