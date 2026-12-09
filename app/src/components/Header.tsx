import Link from "next/link";
import { BellIcon } from "./BellIcon";
import { ConnectButton } from "./ConnectButton";
import { isTestnet, chain } from "@/lib/env";

const nav = [
  ["Wars", "/"],
  ["Leaderboard", "/leaderboard"],
  ["Stats", "/stats"],
  ["My wars", "/me"],
] as const;

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ink/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4">
        <Link href="/" className="flex items-center gap-2 font-display text-lg font-bold tracking-tight">
          <BellIcon className="h-6 w-6 text-bell" />
          Bellwar
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {nav.map(([label, href]) => (
            <Link key={href} href={href} className="rounded-lg px-3 py-1.5 text-sm text-mute hover:bg-panel-2 hover:text-white">
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          {isTestnet && <span className="chip hidden text-bell sm:inline-flex">{chain.name}</span>}
          <ConnectButton />
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto border-t border-line px-4 py-2 md:hidden">
        {nav.map(([label, href]) => (
          <Link key={href} href={href} className="shrink-0 rounded-lg px-3 py-1 text-sm text-mute hover:text-white">
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
