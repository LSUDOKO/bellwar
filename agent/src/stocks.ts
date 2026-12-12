import { createPublicClient, http, parseAbi, type Address } from "viem";
import { base } from "viem/chains";
import { config } from "./config.ts";

const API = "https://api.coinbase.com/v1/tokenized-stocks";

export type Stock = { symbol: string; name: string; address: Address; feed?: Address };
export type Quote = Stock & { price: number; prevPrice: number; roundId: bigint; updatedAt: number };

const feedAbi = parseAbi([
  "function decimals() view returns (uint8)",
  "function latestRoundData() view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)",
  "function getRoundData(uint80 roundId) view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)",
]);

async function get<T>(path: string): Promise<T> {
  const r = await fetch(`${API}${path}`, { headers: { accept: "application/json" } });
  if (!r.ok) throw new Error(`Tokenized Stocks API ${path}: ${r.status}`);
  return r.json() as Promise<T>;
}

/** Every page of a list endpoint. The API returns 100 rows per page and a next_page_token. */
async function getAll<T>(path: string, key: string): Promise<T[]> {
  const out: T[] = [];
  let token = "";
  do {
    const page = await get<Record<string, unknown> & { next_page_token?: string }>(
      `${path}?page_size=500${token ? `&page_token=${encodeURIComponent(token)}` : ""}`,
    );
    out.push(...((page[key] as T[]) ?? []));
    token = page.next_page_token ?? "";
  } while (token);
  return out;
}

/** All Coinbase tokenized stocks on Base with their Chainlink NAV feed. */
export async function listStocks(): Promise<Stock[]> {
  const [tokens, nav_feeds] = await Promise.all([
    getAll<{ contract_address: Address; symbol: string; name: string }>("", "tokens"),
    getAll<{ contract_address: Address; nav_feed_address: Address }>("/nav-feeds", "nav_feeds"),
  ]);
  const feeds = new Map(nav_feeds.map((f) => [f.contract_address.toLowerCase(), f.nav_feed_address]));
  return tokens.map((t) => ({
    symbol: t.symbol,
    name: t.name,
    address: t.contract_address,
    feed: feeds.get(t.contract_address.toLowerCase()),
  }));
}

const mainnet = createPublicClient({ chain: base, transport: http(config.mainnetRpcUrl) });

/** Latest NAV and the previous round's NAV from each stock's Chainlink feed (one multicall batch). */
export async function quote(stocks: Stock[]): Promise<Quote[]> {
  const withFeed = stocks.filter((s): s is Stock & { feed: Address } => !!s.feed);
  const latest = await mainnet.multicall({
    contracts: withFeed.flatMap((s) => [
      { address: s.feed, abi: feedAbi, functionName: "latestRoundData" } as const,
      { address: s.feed, abi: feedAbi, functionName: "decimals" } as const,
    ]),
  });
  const prevCalls = withFeed.map((s, i) => {
    const r = latest[i * 2].result as readonly [bigint, bigint, bigint, bigint, bigint] | undefined;
    return { address: s.feed, abi: feedAbi, functionName: "getRoundData", args: [r ? r[0] - 1n : 0n] } as const;
  });
  const prev = await mainnet.multicall({ contracts: prevCalls });

  const out: Quote[] = [];
  withFeed.forEach((s, i) => {
    const r = latest[i * 2].result as readonly [bigint, bigint, bigint, bigint, bigint] | undefined;
    const dec = latest[i * 2 + 1].result as number | undefined;
    const p = prev[i].result as readonly [bigint, bigint, bigint, bigint, bigint] | undefined;
    if (!r || dec === undefined || !p || p[1] <= 0n) return;
    const scale = 10 ** dec;
    out.push({ ...s, price: Number(r[1]) / scale, prevPrice: Number(p[1]) / scale, roundId: r[0], updatedAt: Number(r[3]) });
  });
  return out;
}

export const movePct = (q: { price: number; prevPrice: number }) => ((q.price - q.prevPrice) / q.prevPrice) * 100;

/** Ticker without the Coinbase "c" suffix, e.g. NVDAc -> NVDA. */
export const ticker = (symbol: string) => symbol.replace(/c$/, "");
