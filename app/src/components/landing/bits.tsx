"use client";
import { useState } from "react";
import { addresses, explorer, isConfigured } from "@/lib/env";

/** The WarRoom contract address with a copy button, like a memecoin's CA bar. */
export function ContractBar({ dark = true }: { dark?: boolean }) {
  const [copied, setCopied] = useState(false);
  const a = addresses.warRoom;
  if (!isConfigured) return null;
  return (
    <div className={`flex w-full min-w-0 items-center gap-2 overflow-hidden rounded-xl border-2 border-ink py-1 pl-4 pr-1 text-ink sm:w-auto sm:flex-1 ${dark ? "bg-lav" : "bg-white"}`}>
      <span className="shrink-0">CA:</span>
      <a href={`${explorer}/address/${a}`} target="_blank" rel="noreferrer" className="min-w-0 truncate text-sm hover:underline sm:text-base">
        {a}
      </a>
      <button
        type="button"
        aria-label={copied ? "Copied" : "Copy contract address"}
        title={copied ? "Copied" : "Copy"}
        className="ml-auto grid h-10 w-11 shrink-0 place-items-center rounded-lg bg-[linear-gradient(180deg,#d24cf0,#7b2cc4)] text-white"
        onClick={() => {
          navigator.clipboard.writeText(a);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? <CheckIcon /> : <CopyIcon />}
      </button>
    </div>
  );
}

const share = encodeURIComponent("Meme wars on the stock market bell. Back a meme with USDC, the winner launches on Base:");

export function Socials() {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://bellwar.adoranto737.workers.dev";
  const links = [
    { label: "Share on X", href: `https://x.com/intent/post?text=${share}&url=${encodeURIComponent(site)}`, icon: <XIcon /> },
    { label: "Source code on GitHub", href: "https://github.com/LSUDOKO/bellwar", icon: <GitHubIcon /> },
    { label: "WarRoom contract on Basescan", href: `${explorer}/address/${addresses.warRoom}`, icon: <ScanIcon /> },
  ];
  return (
    <div className="flex gap-2.5">
      {links.map((l) => (
        <a
          key={l.label}
          href={l.href}
          target="_blank"
          rel="noreferrer"
          aria-label={l.label}
          title={l.label}
          className="icon-btn"
        >
          {l.icon}
        </a>
      ))}
    </div>
  );
}

const XIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
    <path d="M18.9 2H22l-7.6 8.7L23 22h-6.8l-5.3-6.9L4.8 22H1.7l8.1-9.3L1 2h7l4.8 6.3L18.9 2Zm-1.2 18h1.9L6.4 4H4.4l13.3 16Z" />
  </svg>
);

const GitHubIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
    <path d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.6 2.4 1.1 3 .9.1-.7.4-1.1.6-1.4-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.8 1a9.6 9.6 0 0 1 5 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.8V21c0 .3.2.6.7.5A10 10 0 0 0 12 2Z" />
  </svg>
);

const ScanIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="m15.5 15.5 5 5M8 10.5h5M10.5 8v5" />
  </svg>
);

const CopyIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <rect x="8" y="8" width="12" height="12" rx="2.5" />
    <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
  </svg>
);

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);
