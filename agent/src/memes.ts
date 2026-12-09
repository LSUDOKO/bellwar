import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { config } from "./config.ts";

export const Meme = z.object({
  name: z.string().min(1).max(32),
  symbol: z.string().regex(/^[A-Z0-9]{1,10}$/),
  caption: z.string().min(1).max(140),
});
export type Meme = z.infer<typeof Meme>;

const Drafts = z.object({ memes: z.array(Meme).min(2).max(3) });

const SYSTEM = `You are the Bellringer, the meme writer for Bellwar, a game on Base where memes compete after a
tokenized stock makes a big move. Given a market event, write three distinct meme coin concepts that riff on it.

Each meme has a short name (max 32 chars), a ticker (2-10 uppercase letters/digits, no $), and a punchy caption
(max 140 chars) that reads well on a square card. Make the three angles different: one bullish, one bearish or
ironic, one absurd. Be funny and specific to the company and the move. No slurs, no claims of real financial
returns, no impersonating real people, and never present the coin as the stock itself.`;

/** Drafts memes with Claude; falls back to templates when no API key is set or the call fails. */
export async function draftMemes(bell: string, company: string): Promise<{ memes: Meme[]; source: "claude" | "template" }> {
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) return { memes: templateMemes(bell), source: "template" };
  try {
    const client = new Anthropic();
    const res = await client.beta.messages.parse({
      model: config.anthropicModel,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(Drafts) },
      system: SYSTEM,
      messages: [{ role: "user", content: `Market event: ${bell}\nCompany: ${company}` }],
    });
    if (res.stop_reason === "refusal" || !res.parsed_output) throw new Error(`no drafts (${res.stop_reason})`);
    return { memes: res.parsed_output.memes, source: "claude" };
  } catch (e) {
    console.warn(`[memes] Claude drafting failed, using templates: ${(e as Error).message}`);
    return { memes: templateMemes(bell), source: "template" };
  }
}

/** Deterministic memes so the agent works with no AI key at all. */
export function templateMemes(bell: string): Meme[] {
  const t = (bell.match(/^[A-Z.]+/)?.[0] ?? "STOCK").replace(/\./g, "").slice(0, 6);
  const up = /\+/.test(bell);
  return [
    { name: `${t} To The Moon`, symbol: `${t}MOON`.slice(0, 10), caption: up ? `${bell}. Wen lambo? Now lambo.` : `${bell}. Buy the dip, they said.` },
    { name: `${t} Bagholder`, symbol: `${t}BAG`.slice(0, 10), caption: up ? `Sold the day before ${bell}. Classic.` : `${bell}. Diamond hands, cardboard wallet.` },
    { name: `${t} Bell Ringer`, symbol: `${t}BELL`.slice(0, 10), caption: `Somebody rang the bell: ${bell}. 🔔` },
  ];
}
