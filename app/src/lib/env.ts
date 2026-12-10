import { base, baseSepolia, foundry } from "viem/chains";
import type { Address } from "viem";

const chainName = process.env.NEXT_PUBLIC_CHAIN ?? "base-sepolia";

export const chain = chainName === "base" ? base : chainName === "anvil" ? foundry : baseSepolia;

export const rpcUrl = process.env.NEXT_PUBLIC_RPC_URL || chain.rpcUrls.default.http[0];

function addr(v: string | undefined): Address {
  return (v && /^0x[0-9a-fA-F]{40}$/.test(v) ? v : "0x0000000000000000000000000000000000000000") as Address;
}

export const addresses = {
  warRoom: addr(process.env.NEXT_PUBLIC_WAR_ROOM),
  router: addr(process.env.NEXT_PUBLIC_LAUNCH_ROUTER),
  points: addr(process.env.NEXT_PUBLIC_SEASON_POINTS),
  usdc: addr(process.env.NEXT_PUBLIC_USDC),
};

/** Tokenized stocks the app knows about: "SYMBOL:0xaddr,SYMBOL:0xaddr". */
export const stocks: { symbol: string; address: Address }[] = (process.env.NEXT_PUBLIC_STOCKS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean)
  .map((s) => {
    const [symbol, address] = s.split(":");
    return { symbol, address: addr(address) };
  });

export const builderCode = process.env.NEXT_PUBLIC_BUILDER_CODE || "bc_oke9n14n";
export const paymasterUrl = process.env.NEXT_PUBLIC_PAYMASTER_URL ?? "";
export const isTestnet = chain.id !== base.id;
export const explorer = chain.blockExplorers?.default.url ?? "";
export const isConfigured = addresses.warRoom !== "0x0000000000000000000000000000000000000000";
