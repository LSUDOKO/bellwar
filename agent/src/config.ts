import { base, baseSepolia, foundry } from "viem/chains";
import type { Address, Hex } from "viem";

const env = process.env;
const name = env.CHAIN ?? "base-sepolia";

export const config = {
  chain: name === "base" ? base : name === "anvil" ? foundry : baseSepolia,
  rpcUrl: env.RPC_URL,
  /** Mainnet RPC for reading real Chainlink NAV feeds, even while wars run on testnet. */
  mainnetRpcUrl: env.MAINNET_RPC_URL ?? "https://mainnet.base.org",
  privateKey: env.AGENT_PRIVATE_KEY as Hex | undefined,
  warRoom: env.WAR_ROOM as Address | undefined,
  /** Earlier WarRoom deployments ("0x..,0x.."): no new wars, but their closed wars are still settled. */
  legacyWarRooms: (env.LEGACY_WAR_ROOMS ?? "").split(",").map((s) => s.trim()).filter(Boolean) as Address[],
  arenaId: Number(env.ARENA_ID ?? 0),
  /** Builder Code for the agent wallet (POST api.base.dev/v1/agents/builder-codes). */
  builderCode: env.BUILDER_CODE ?? "bc_oke9n14n",
  anthropicModel: env.ANTHROPIC_MODEL ?? "claude-opus-5-5",
  /** Absolute % move between Chainlink rounds that rings the bell. */
  bellThresholdPct: Number(env.BELL_THRESHOLD_PCT ?? 4),
  warMinutes: Number(env.WAR_MINUTES ?? 60),
  maxWarsPerRun: Number(env.MAX_WARS_PER_RUN ?? 3),
  /** "SYMBOL:0xaddr,..." maps a real ticker to the token a war is paired with (mock stocks on testnet). */
  stockMap: Object.fromEntries(
    (env.STOCKS ?? "")
      .split(",")
      .filter(Boolean)
      .map((s) => s.trim().split(":") as [string, string]),
  ) as Record<string, Address>,
  statePath: env.STATE_PATH ?? ".bellringer-state.json",
  pollSeconds: Number(env.POLL_SECONDS ?? 300),
  dryRun: env.DRY_RUN === "1" || !env.AGENT_PRIVATE_KEY,
};
