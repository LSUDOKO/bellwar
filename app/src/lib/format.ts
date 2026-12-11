import { formatUnits } from "viem";

export const usd = (v: bigint | undefined, dp = 2) =>
  v === undefined ? "—" : `$${Number(formatUnits(v, 6)).toLocaleString(undefined, { maximumFractionDigits: dp })}`;

export const compact = (v: bigint | number | undefined, decimals = 0) => {
  if (v === undefined) return "—";
  const n = typeof v === "bigint" ? Number(formatUnits(v, decimals)) : v;
  return Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(n);
};

export const short = (a?: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "");

export function timeLeft(closesAt: bigint, now: number) {
  const s = Math.max(0, Number(closesAt) - Math.floor(now / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return { done: s === 0, label: h > 0 ? `${h}h ${m}m` : `${m}m ${sec.toString().padStart(2, "0")}s` };
}

/**
 * A meme `uri` is an image link, a caption, or an image link followed by a space and a caption.
 * Captions without an image are rendered into a card by /api/meme-image.
 */
const URL_RE = /^(https?|ipfs):\/\/\S+/;
export function memeImage(m: { name: string; symbol: string; uri: string }, stock = "") {
  const url = m.uri.match(URL_RE)?.[0];
  if (url) return url.replace(/^ipfs:\/\//, "https://ipfs.io/ipfs/");
  const q = new URLSearchParams({ name: m.name, symbol: m.symbol, caption: m.uri, stock });
  return `/api/meme-image?${q}`;
}

export function memeCaption(m: { uri: string }) {
  return m.uri.replace(URL_RE, "").trim();
}
