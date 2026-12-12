/**
 * Deploys MockStockToken stand-ins on Base Sepolia for tokenized stocks that don't have one yet, seeded with the
 * real stock's current Chainlink NAV, and records them in deployments/base-sepolia.json.
 *
 *   doppler run -p bellwar -c dev -- npx tsx scripts/deploy-stocks.ts METAc GOOGLc
 *
 * Uses the agent wallet, so every transaction carries the Builder Code like the rest of the agent's traffic.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { Attribution } from "ox/erc8021";
import { createWalletClient, http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { publicClient } from "../src/chain.ts";
import { config } from "../src/config.ts";
import { listStocks, quote } from "../src/stocks.ts";

const deploymentsPath = new URL("../../deployments/base-sepolia.json", import.meta.url);
const artifact = JSON.parse(
  readFileSync(new URL("../../contracts/out/MockStockToken.sol/MockStockToken.json", import.meta.url), "utf8"),
);

if (config.chain.id !== 84532) throw new Error("deploy-stocks only runs on Base Sepolia");
if (!config.privateKey) throw new Error("AGENT_PRIVATE_KEY is not set");

const deployments = JSON.parse(readFileSync(deploymentsPath, "utf8"));
const wanted = process.argv.slice(2).filter((s) => !deployments.stocks[s]);
if (wanted.length === 0) {
  console.log("nothing to deploy");
  process.exit(0);
}

const quotes = await quote((await listStocks()).filter((s) => wanted.includes(s.symbol)));
const missing = wanted.filter((s) => !quotes.some((q) => q.symbol === s));
if (missing.length) throw new Error(`no NAV feed for ${missing.join(", ")}`);

const wallet = createWalletClient({
  account: privateKeyToAccount(config.privateKey),
  chain: config.chain,
  transport: http(config.rpcUrl),
  dataSuffix: Attribution.toDataSuffix({ codes: [config.builderCode] }),
});

for (const q of quotes) {
  const name = `${q.name.replace(/,? Inc\.?$|,? Corporation$| Corp\.$/, "")} (test)`;
  const hash = await wallet.deployContract({
    abi: artifact.abi,
    bytecode: artifact.bytecode.object as Hex,
    args: [name, q.symbol, BigInt(Math.round(q.price * 1e8))],
  });
  const { contractAddress, status } = await publicClient.waitForTransactionReceipt({ hash });
  if (status !== "success" || !contractAddress) throw new Error(`${q.symbol} deploy failed: ${hash}`);
  deployments.stocks[q.symbol] = contractAddress;
  writeFileSync(deploymentsPath, JSON.stringify(deployments, null, 2) + "\n");
  console.log(`${q.symbol} ${contractAddress} nav $${q.price.toFixed(2)} tx ${hash}`);
}

console.log(`STOCKS=${Object.entries(deployments.stocks).map(([s, a]) => `${s}:${a}`).join(",")}`);
