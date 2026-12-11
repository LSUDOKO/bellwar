import type { Address } from "viem";
import { detectBells, bellKey, bellText } from "./bells.ts";
import { agentAddress, canLaunch, openWar, settleDue } from "./chain.ts";
import { config } from "./config.ts";
import { draftMemes, type Meme } from "./memes.ts";
import { pickImages } from "./images.ts";

const withImages = (sym: string, memes: Meme[]) => {
  const imgs = pickImages(sym, memes.length);
  return memes.map((m, i) => ({ ...m, image: imgs[i] }));
};
import { listStocks, quote, ticker } from "./stocks.ts";
import { loadState, saveState } from "./state.ts";

const log = (...a: unknown[]) => console.log(new Date().toISOString(), ...a);

/** The war is paired with the mapped token (a mock on testnet), or the real stock on mainnet. */
function pairedToken(symbol: string, real: Address): Address | undefined {
  return config.stockMap[symbol] ?? (config.chain.id === 8453 ? real : undefined);
}

async function ring() {
  const state = loadState();
  const stocks = await listStocks();
  const quotes = await quote(stocks);
  log(`[bell] ${quotes.length} NAV feeds read on Base mainnet`);
  const paired = quotes.filter((q) => pairedToken(q.symbol, q.address));
  const launchable = config.warRoom ? await Promise.all(paired.map((q) => canLaunch(pairedToken(q.symbol, q.address)!))) : [];
  const playable = config.warRoom ? paired.filter((_, i) => launchable[i]) : paired;
  const bells = detectBells(playable, config.bellThresholdPct, new Set(state.rung), config.maxWarsPerRun);
  if (bells.length === 0) log(`[bell] no move ≥ ${config.bellThresholdPct}% on ${playable.length} playable stocks`);

  for (const b of bells) {
    const drafted = await draftMemes(b.text, b.quote.name);
    const { source } = drafted;
    const memes = withImages(b.quote.symbol, drafted.memes);
    log(`[bell] ${b.text} — ${memes.length} memes (${source}):`, memes.map((m) => `$${m.symbol}`).join(" "));
    if (config.dryRun) {
      log("[bell] dry run, not opening war");
    } else {
      const { warId, hash } = await openWar(pairedToken(b.quote.symbol, b.quote.address)!, b.text, memes, agentAddress()!);
      log(`[bell] opened war #${warId} tx ${hash}`);
    }
    state.rung.push(bellKey(b.quote));
  }
  saveState(state);
}

/** Opens a war by hand: `demo NVDAc 6.2` (useful for demos and testnet when markets are quiet). */
async function demo(symbol: string, move: number) {
  const stock = config.stockMap[symbol];
  if (!stock) throw new Error(`${symbol} is not in STOCKS`);
  const text = bellText({ symbol, price: 100 * (1 + move / 100) }, move).replace(/ to \$[\d.]+$/, "");
  const drafted = await draftMemes(text, ticker(symbol));
  const { source } = drafted;
  const memes = withImages(symbol, drafted.memes);
  log(`[demo] ${text} — memes (${source}):`, memes);
  if (config.dryRun) return log("[demo] dry run, not opening war");
  const { warId, hash } = await openWar(stock, text, memes, agentAddress()!);
  log(`[demo] opened war #${warId} tx ${hash}`);
}

async function settle() {
  const ids = await settleDue();
  log(ids.length ? `[settle] ${config.dryRun ? "would settle" : "settled"} ${ids.join(", ")}` : "[settle] nothing to settle");
}

async function main() {
  const [cmd = "once", ...args] = process.argv.slice(2);
  log(`Bellringer on ${config.chain.name}${config.dryRun ? " (dry run)" : ""}, builder code ${config.builderCode || "none"}`);
  if (cmd === "demo") return demo(args[0] ?? "NVDAc", Number(args[1] ?? 6.2));
  if (cmd === "settle") return settle();
  if (cmd === "bell") return ring();
  if (cmd === "once") {
    await ring();
    if (config.warRoom) await settle();
    return;
  }
  if (cmd === "watch") {
    for (;;) {
      await ring().catch((e) => log("[bell] error", e.message));
      if (config.warRoom) await settle().catch((e) => log("[settle] error", e.message));
      await new Promise((r) => setTimeout(r, config.pollSeconds * 1000));
    }
  }
  throw new Error(`unknown command ${cmd} (once | watch | bell | settle | demo SYMBOL MOVE)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
