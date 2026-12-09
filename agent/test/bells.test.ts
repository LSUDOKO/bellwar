import { test } from "node:test";
import assert from "node:assert/strict";
import { detectBells, bellKey, bellText } from "../src/bells.ts";
import { Meme, templateMemes } from "../src/memes.ts";
import { movePct, ticker } from "../src/stocks.ts";

const q = (symbol: string, prevPrice: number, price: number, roundId = 1n) => ({
  symbol, name: symbol, address: "0x0000000000000000000000000000000000000001" as const, price, prevPrice, roundId, updatedAt: 0,
});

test("movePct and ticker", () => {
  assert.equal(movePct({ prevPrice: 100, price: 106.2 }).toFixed(1), "6.2");
  assert.equal(ticker("NVDAc"), "NVDA");
  assert.equal(ticker("BRK.Bc"), "BRK.B");
});

test("detectBells keeps big moves, biggest first, both directions", () => {
  const bells = detectBells([q("AAPLc", 100, 101), q("NVDAc", 100, 106), q("TSLAc", 100, 91)], 4, new Set(), 5);
  assert.deepEqual(bells.map((b) => b.quote.symbol), ["TSLAc", "NVDAc"]);
  assert.match(bells[0].text, /^TSLA -9\.0% to \$91\.00$/);
  assert.match(bells[1].text, /^NVDA \+6\.0%/);
});

test("detectBells skips rounds that already rang and respects max", () => {
  const quotes = [q("NVDAc", 100, 110, 7n), q("TSLAc", 100, 90, 3n), q("AMDc", 100, 95)];
  const rung = new Set([bellKey(quotes[0])]);
  const bells = detectBells(quotes, 4, rung, 1);
  assert.deepEqual(bells.map((b) => b.quote.symbol), ["TSLAc"]);
});

test("bellText stays within the contract's 200-byte limit", () => {
  assert.ok(bellText({ symbol: "X".repeat(300), price: 1 }, 5).length <= 200);
});

test("template memes satisfy the onchain meme rules", () => {
  for (const bell of ["NVDA +6.2% to $180.00", "BRK.B -4.1% to $450.00", "QBTS +12.0%"]) {
    const memes = templateMemes(bell);
    assert.equal(memes.length, 3);
    for (const m of memes) Meme.parse(m);
    assert.equal(new Set(memes.map((m) => m.symbol)).size, 3, "unique tickers");
  }
});
