"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ConnectButton } from "./ConnectButton";
import { isTestnet, chain } from "@/lib/env";

const nav = [
  ["Wars", "/#wars"],
  ["How To Play", "/#how"],
  ["Leaderboard", "/leaderboard"],
  ["Stats", "/stats"],
  ["My Wars", "/me"],
] as const;

export function Header() {
  const path = usePathname();
  return (
    <header className="sticky top-3 z-40 mx-auto max-w-6xl px-4 pt-3">
      <div className="flex items-center gap-3 rounded-xl border-2 border-ink bg-lav px-3 py-2 shadow-[0_4px_0_rgb(0_0_0/0.25)] sm:px-4">
        <Link href="/" className="shrink-0" aria-label="Bellwar home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/art/logo.svg" alt="Bellwar" className="h-8 w-auto sm:h-9" />
        </Link>
        <nav className="mx-auto hidden items-center gap-2 lg:flex">
          {nav.map(([label, href]) => (
            <Link key={href} href={href} className={href === path ? "btn-lime" : "btn-ghost"}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          {isTestnet && <span className="chip hidden bg-gold 2xl:inline-flex">{chain.name}</span>}
          <ConnectButton />
        </div>
      </div>
      <nav className="mt-2 flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none] lg:hidden">
        {nav.map(([label, href]) => (
          <Link key={href} href={href} className={`shrink-0 ${href === path ? "btn-lime" : "btn-ghost"}`}>
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
