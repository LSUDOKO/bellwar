import { movePct, ticker, type Quote } from "./stocks.ts";

export type Bell = { quote: Quote; move: number; text: string };

/** Picks the biggest movers past the threshold that haven't rung for this Chainlink round yet. */
export function detectBells(quotes: Quote[], thresholdPct: number, rung: Set<string>, max: number): Bell[] {
  return quotes
    .map((q) => ({ quote: q, move: movePct(q) }))
    .filter((b) => Math.abs(b.move) >= thresholdPct && !rung.has(bellKey(b.quote)))
    .sort((a, b) => Math.abs(b.move) - Math.abs(a.move))
    .slice(0, max)
    .map((b) => ({ ...b, text: bellText(b.quote, b.move) }));
}

export const bellKey = (q: Pick<Quote, "symbol" | "roundId">) => `${q.symbol}:${q.roundId}`;

export function bellText(q: Pick<Quote, "symbol" | "price">, move: number) {
  const dir = move >= 0 ? "+" : "";
  return `${ticker(q.symbol)} ${dir}${move.toFixed(1)}% to $${q.price.toFixed(2)}`.slice(0, 200);
}
