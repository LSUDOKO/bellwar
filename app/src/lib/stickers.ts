/** Mascot for each tokenized stock; the Bellringer stands in for any other. */
const MASCOTS: Record<string, string> = {
  NVDAc: "/stickers/bull-nvda.webp",
  TSLAc: "/stickers/rocket-tsla.webp",
  AAPLc: "/stickers/gladiator-aapl.webp",
  COINc: "/stickers/coin-bull.webp",
};

export const mascot = (symbol: string) => MASCOTS[symbol] ?? "/stickers/bellringer.webp";
