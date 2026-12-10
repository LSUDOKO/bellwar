"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ConnectButton } from "./ConnectButton";
import { isTestnet, chain } from "@/lib/env";

const nav = [
  ["Wars", "/#wars"],
  ["How to play", "/#how"],
  ["Leaderboard", "/leaderboard"],
  ["Stats", "/stats"],
  ["My wars", "/me"],
] as const;

export function Header() {
  const path = usePathname();
  return (
    <header className="sticky top-3 z-40 mx-auto max-w-6xl px-4 pt-3">
      <div className="flex items-center gap-3 rounded-2xl border-[3px] border-ink bg-lilac-pale px-3 py-2 shadow-[4px_4px_0_var(--color-ink)]">
        <Link href="/" className="flex items-center gap-1.5" aria-label="Bellwar home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/stickers/arena-bell.webp" alt="" className="h-8 w-auto -rotate-12" />
          <span className="heading text-xl text-grape [-webkit-text-stroke:1px_var(--color-ink)]">BELLWAR</span>
        </Link>
        <nav className="mx-auto hidden items-center gap-2 lg:flex">
          {nav.map(([label, href]) => {
            const active = href === path;
            return (
              <Link
                key={href}
                href={href}
                className={`rounded-lg border-2 border-ink px-3 py-1 text-sm font-extrabold transition-colors ${active ? "bg-lime" : "bg-white hover:bg-lime"}`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          {isTestnet && <span className="chip hidden bg-gold sm:inline-flex">{chain.name}</span>}
          <ConnectButton />
        </div>
      </div>
      <nav className="mt-2 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] lg:hidden">
        {nav.map(([label, href]) => (
          <Link key={href} href={href} className="shrink-0 rounded-lg border-2 border-ink bg-white px-3 py-1 text-sm font-extrabold">
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
