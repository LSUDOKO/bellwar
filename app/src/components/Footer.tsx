import Link from "next/link";
import { Socials } from "./landing/bits";

const links = [
  ["WARS", "/#wars"],
  ["HOW TO PLAY", "/#how"],
  ["LEADERBOARD", "/leaderboard"],
  ["STATS", "/stats"],
] as const;

export function Footer() {
  return (
    <footer className="band mt-32 pb-10 pt-12">
      <div className="mx-auto grid max-w-6xl items-end gap-8 px-4 md:grid-cols-[1fr_auto]">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/art/logo.svg" alt="Bellwar" className="h-12 w-auto" />
          <nav className="mt-6 flex flex-col gap-1">
            {links.map(([label, href]) => (
              <Link key={href} href={href} className="heading w-fit text-[clamp(2rem,6vw,3.6rem)] hover:text-lime">
                {label}
              </Link>
            ))}
          </nav>
          <div className="mt-6">
            <Socials />
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/stickers/gladiator-aapl.webp" alt="" className="sticker hidden w-64 md:block" />
      </div>
      <p className="mx-auto mt-10 max-w-6xl px-4 text-sm leading-relaxed text-plum">
        Bellwar Is A Meme Game Around Tokenized-Stock Market Events On Base. Memecoins Are Not Stocks And Carry No Rights
        To The Underlying Company. Not Available To US Persons. Nothing Here Is Financial Advice.
      </p>
    </footer>
  );
}
