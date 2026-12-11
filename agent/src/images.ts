/** Public-domain / CC0 photos served by the app at /memes (credits in app/public/memes/CREDITS.md). */
const SITE = process.env.SITE_URL ?? "https://bellwar.adoranto737.workers.dev";

const POOL: Record<string, string[]> = {
  NVDA: ["gpu-fans", "gpu-rig", "cpu", "memory-chips"],
  TSLA: ["light-car", "ev-charger", "rocket", "purple-storm"],
  AAPL: ["red-apple", "apples", "apple-tree", "phone", "phone-earbuds"],
  COIN: ["bitcoin-swirl", "bitcoin-network", "gold-coins", "gold-coin"],
  ANT: ["robot-arm", "memory-chips", "purple-storm", "cpu"],
};
const ANY = ["bull-statue", "black-bear", "grizzly", "golden-moon", "moon", "cash-stack", "calculator-cash", "chart-laptop", "red-chart", "chart-glow", "chart-screens", "exchange-board", "rocket"];

export const imageUrl = (name: string) => `${SITE}/memes/${name}.jpg`;

/** n distinct photos for a ticker: its own pool first, then generic market shots, rotated by seed. */
export function pickImages(ticker: string, n: number, seed = Date.now()): string[] {
  const own = POOL[ticker.replace(/c$/, "").replace(/\./g, "")] ?? [];
  const all = [...own, ...ANY.filter((x) => !own.includes(x))];
  const start = Math.abs(Math.floor(seed)) % Math.max(own.length, 1);
  return Array.from({ length: n }, (_, i) => imageUrl(all[(start + i) % all.length]));
}
