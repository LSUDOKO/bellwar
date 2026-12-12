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
  /** The first WarRoom on Base Sepolia: no new wars, but its wars stay listed, settleable and claimable. */
  legacyWarRoom: addr(
    process.env.NEXT_PUBLIC_LEGACY_WAR_ROOM ??
      (chainName === "base-sepolia" ? "0x0913649F0Da44608d68C8c6B2120eeD32BD588A9" : undefined),
  ),
  router: addr(process.env.NEXT_PUBLIC_LAUNCH_ROUTER),
  points: addr(process.env.NEXT_PUBLIC_SEASON_POINTS),
  usdc: addr(process.env.NEXT_PUBLIC_USDC),
};

/** Test stock tokens on Base Sepolia (mirror of deployments/base-sepolia.json; the app build cannot read files
 *  outside app/). */
const SEPOLIA_STOCKS: Record<string, string> = {
  NVDAc: "0xb492f39D3Ced8Ff30Dbf30bA2363eaE23178B307",
  TSLAc: "0x3aDdA34b83695540a7b71856A6B8029c81a1Ec69",
  AAPLc: "0xE7d7c3A2271e0F1001872C2060293d00Be15eFf3",
  COINc: "0x68ABb29989D7AeDDa2A558A67aB0166B46626B46",
  ANTc: "0x00a7cE13A16ec97A9427C6dc3f3324B3d431ebF0",
  GOOGLc: "0x518d516A6b8478B56878b11BD5b8f18a57f315A5",
  SNDKc: "0xa1d5CC8D2AC4e2a8720a63a77A0cAAcA01d6B659",
  MSTRc: "0xe62b15efeC8f35e8dd2c6E9AD87845c06D4fF76e",
  SPCXc: "0x14B524F032443bA73eDdAa75c96135EB155Dd811",
  METAc: "0xc5f576Aa12B9c5E51446D3bb8dA794F4E3E7C0E7",
  MSFTc: "0xF849dfC36dcF4d78B3bdA17543682Ec5576Ac27a",
  AMZNc: "0x2888183ED1dF18C0A954C88e927a51B46bE5F331",
};

/** Tokenized stocks the app knows about: NEXT_PUBLIC_STOCKS ("SYMBOL:0xaddr,...") plus, on testnet, the list above. */
const envStocks = (process.env.NEXT_PUBLIC_STOCKS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean)
  .map((s) => {
    const [symbol, address] = s.split(":");
    return { symbol, address: addr(address) };
  });
const deployedStocks = chain.id === baseSepolia.id
  ? Object.entries(SEPOLIA_STOCKS).map(([symbol, address]) => ({ symbol, address: addr(address) }))
  : [];
export const stocks: { symbol: string; address: Address }[] = [...envStocks, ...deployedStocks].filter(
  (s, i, all) => all.findIndex((t) => t.address.toLowerCase() === s.address.toLowerCase()) === i,
);

export const builderCode = process.env.NEXT_PUBLIC_BUILDER_CODE || "bc_oke9n14n";
export const paymasterUrl = process.env.NEXT_PUBLIC_PAYMASTER_URL ?? "";
export const isTestnet = chain.id !== base.id;
export const explorer = chain.blockExplorers?.default.url ?? "";
export const isConfigured = addresses.warRoom !== "0x0000000000000000000000000000000000000000";
