#!/usr/bin/env node
/**
 * Real end-to-end Bellwar demo on Base Sepolia using ONE funded wallet.
 *
 * What it does (per war):
 *  1. Opens a war (operator role) with 3 memes about a tokenized stock.
 *  2. Backs two memes with USDC from the same wallet (real onchain txs).
 *  3. Waits for the war to close.
 *  4. Settles the war (permissionless).
 *  5. Claims coins/refund for the wallet.
 *
 * Usage:
 *   PRIVATE_KEY=0x... node scripts/e2e-demo.mjs [--count 10] [--minutes 5]
 *
 * Notes:
 * - Uses the deployed Base Sepolia contracts in deployments/base-sepolia.json.
 * - Needs Base Sepolia ETH for gas and mock USDC (script will faucet if needed).
 * - PRIVATE_KEY is read from env only; never printed.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createPublicClient,
  createWalletClient,
  erc20Abi,
  formatUnits,
  getContract,
  http,
  parseAbi,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { baseSepolia } from "viem/chains";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const dep = JSON.parse(fs.readFileSync(path.join(root, "deployments/base-sepolia.json"), "utf8"));

const args = process.argv.slice(2);
const getArg = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : def;
};
const COUNT = Number(getArg("--count", "10"));
const MINUTES = Number(getArg("--minutes", "5")); // contract minimum is 5
const RPC = process.env.RPC_URL || process.env.BASE_SEPOLIA_RPC_URL || "https://sepolia.base.org";

const pk = process.env.PRIVATE_KEY || process.env.AGENT_PRIVATE_KEY;
if (!pk) {
  console.error("Missing PRIVATE_KEY (or AGENT_PRIVATE_KEY) env var.");
  console.error("Run: PRIVATE_KEY=0x... node scripts/e2e-demo.mjs --count 10 --minutes 5");
  process.exit(1);
}

const account = privateKeyToAccount(pk.startsWith("0x") ? pk : `0x${pk}`);
const transport = http(RPC);
const publicClient = createPublicClient({ chain: baseSepolia, transport });
// ERC-8021 Builder Code suffix for bc_oke9n14n, same as Attribution.toDataSuffix in agent/src/chain.ts.
const BUILDER_CODE_SUFFIX = "0x62635f6f6b65396e31346e0b0080218021802180218021802180218021";
const wallet = createWalletClient({ account, chain: baseSepolia, transport, dataSuffix: BUILDER_CODE_SUFFIX });

const WAR_ROOM = dep.contracts.WarRoom;
const USDC = dep.contracts.USDC;
const STOCKS = dep.stocks;

const warRoomAbi = parseAbi([
  "function createWar(address stock,string bell,uint256 duration,uint32 arenaId,(string name,string symbol,string uri,address creator)[] candidates) returns (uint256)",
  "function back(uint256 warId,uint256 memeIdx,uint256 amount)",
  "function settle(uint256 warId)",
  "function claim(uint256 warId)",
  "function claimable(uint256 warId,address user) view returns (uint256 coins,uint256 refund)",
  "function getWar(uint256 warId) view returns ((address stock,string bell,uint64 opensAt,uint64 closesAt,uint32 arenaId,uint8 memeCount,bool settled,bool launched,uint8 winner,uint256 totalBacked,uint256 backers,address coin,uint256 coinsBought))",
  "function getMemes(uint256 warId) view returns ((string name,string symbol,string uri,address creator,uint256 backed,uint256 backers)[])",
  "function warCount() view returns (uint256)",
  "function minBacking() view returns (uint256)",
  "function OPERATOR_ROLE() view returns (bytes32)",
  "function hasRole(bytes32,address) view returns (bool)",
]);

const usdcAbi = [
  ...erc20Abi,
  ...parseAbi(["function faucet()", "function decimals() view returns (uint8)"]),
];

const warRoom = getContract({ address: WAR_ROOM, abi: warRoomAbi, client: { public: publicClient, wallet } });
const usdc = getContract({ address: USDC, abi: usdcAbi, client: { public: publicClient, wallet } });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => new Date().toISOString().replace("T", " ").slice(0, 19);

async function waitTx(hash, label) {
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`${label} failed: ${hash}`);
  console.log(`  ✓ ${label}  tx=${hash}  block=${receipt.blockNumber}  gas=${receipt.gasUsed}`);
  return receipt;
}

async function ensureUsdc() {
  const bal = await usdc.read.balanceOf([account.address]);
  const minNeeded = BigInt(COUNT) * 5n * 10n ** 6n; // generous: 5 USDC per war
  console.log(`[${now()}] USDC balance: ${formatUnits(bal, 6)} USDC`);
  if (bal >= minNeeded) return;
  console.log(`[${now()}] Balance low, calling faucet()...`);
  try {
    const hash = await usdc.write.faucet();
    await waitTx(hash, "faucet() minted 1000 USDC");
  } catch (e) {
    const msg = String(e?.shortMessage || e?.message || e);
    if (msg.includes("FaucetCooldown") || msg.includes("cooldown")) {
      console.log("  ! Faucet on cooldown and balance may be tight. Continuing with current balance.");
    } else {
      throw e;
    }
  }
  const bal2 = await usdc.read.balanceOf([account.address]);
  console.log(`[${now()}] USDC balance now: ${formatUnits(bal2, 6)} USDC`);
}

async function ensureApproval() {
  const needed = BigInt(COUNT) * 20n * 10n ** 6n; // plenty
  const allowance = await usdc.read.allowance([account.address, WAR_ROOM]);
  console.log(`[${now()}] USDC allowance to WarRoom: ${formatUnits(allowance, 6)}`);
  if (allowance >= needed) return;
  const hash = await usdc.write.approve([WAR_ROOM, needed]);
  await waitTx(hash, `approve WarRoom for ${formatUnits(needed, 6)} USDC`);
}

const scenarios = [
  { stock: "NVDAc", bell: "NVDA +6.2% after earnings bell", memes: [["GPU GO BRRR", "GPUGO", "NVDA prints, bears evaporate."], ["EARNINGS ARC", "EARN", "Jensen rang the bell himself."], ["CHIP LORD", "CHIPL", "Silicon season never ends."]] },
  { stock: "TSLAc", bell: "TSLA -5.1% on delivery miss", memes: [["DUMPSTER DELIVERY", "DUMP", "Deliveries missed, memes didn't."], ["ROBOTAXI SOON", "SOON", "Any day now. Again."], ["HODL THE WHEEL", "WHEEL", "Steering into the dip."]] },
  { stock: "AAPLc", bell: "AAPL +3.4% on buyback news", memes: [["BUYBACK DADDY", "BUYBK", "Tim cooked the float."], ["IPHONE SEASON", "IPHN", "New color, same ATH energy."], ["WALL GARDEN W", "GARDN", "Walled garden, open profits."]] },
  { stock: "COINc", bell: "COIN +8.0% as Base volume rips", memes: [["BASED COIN", "BASED", "Onchain summer has a ticker."], ["FEE MACHINE", "FEES", "Volume up, printer louder."], ["ONCHAIN BELT", "BELT", "Coinbase rang the onchain bell."]] },
  { stock: "ANTc", bell: "ANT +12.0% meme-stock ignition", memes: [["ANT ARMY", "ANTSY", "Tiny ticker, giant mandibles."], ["MARCHING ATH", "MARCH", "The colony is buying."], ["QUEEN BID", "QUEEN", "All hail the ANT queen."]] },
  { stock: "NVDAc", bell: "NVDA -2.8% profit taking", memes: [["DIP GPU", "DIPGPU", "Red candle, green conviction."], ["BUY THE DIP CHIP", "BDCHIP", "Retail loaded the cart."], ["JENSEN FOLD", "FOLD", "Paper hands meet silicon."]] },
  { stock: "TSLAc", bell: "TSLA +4.7% robotaxi tease", memes: [["TAXI MODE", "TAXI", "The cab arrived (conceptually)."], ["ELON RANG IT", "ERANG", "One post, one bell."], ["CHARGE UP", "CHRG", "Bulls found a charger."]] },
  { stock: "AAPLc", bell: "AAPL -1.9% China worries", memes: [["CHINA DRAMA", "DRAMA", "Headlines down, ecosystem sticky."], ["SILK ROADBLOCK", "SILK", "Tariff fear, premium peers."], ["COOKED OR COOKING", "COOK", "Tim still in the kitchen."]] },
  { stock: "COINc", bell: "COIN -3.3% SEC noise returns", memes: [["SEC SPEEDRUN", "SEC", "Regulation arc, season 12."], ["COMPLIANCE MEME", "CMPL", "Lawyers billing, holders chilling."], ["BASE STILL BASED", "BSBD", "Noise fades, blocks keep coming."]] },
  { stock: "ANTc", bell: "ANT +7.5% community raid", memes: [["RAID BELL", "RAID", "The colony heard the bell."], ["ANTHILL ATH", "HILL", "Stacking crumbs into candles."], ["MANDIBLE MODE", "MANDI", "Tiny but vicious."]] },
];

function makeCandidates(s, i) {
  const creator = account.address; // same funded wallet
  return s.memes.map(([name, symbol, caption], idx) => ({
    name,
    symbol: `${symbol}${i}`, // unique-ish symbols per war
    uri: `demo://bellwar/war-${i}-meme-${idx} ${caption}`.slice(0, 256),
    creator,
  }));
}

async function main() {
  console.log(`\nBellwar E2E demo (real onchain)`);
  console.log(`  wallet:   ${account.address}`);
  console.log(`  chain:    Base Sepolia (${baseSepolia.id})`);
  console.log(`  warRoom:  ${WAR_ROOM}`);
  console.log(`  usdc:     ${USDC}`);
  console.log(`  wars:     ${COUNT}  duration: ${MINUTES} min each\n`);

  const ethBal = await publicClient.getBalance({ address: account.address });
  console.log(`[${now()}] ETH balance: ${formatUnits(ethBal, 18)} ETH`);
  if (ethBal < 10n ** 15n) throw new Error("Not enough ETH for gas on Base Sepolia.");

  const role = await warRoom.read.OPERATOR_ROLE();
  const isOp = await warRoom.read.hasRole([role, account.address]);
  console.log(`[${now()}] operator role: ${isOp}`);
  if (!isOp) throw new Error("Wallet is not OPERATOR_ROLE on WarRoom; cannot open wars.");

  await ensureUsdc();
  await ensureApproval();

  const minBacking = await warRoom.read.minBacking();
  const backAmount = minBacking * 2n; // 2 USDC per backing
  const beforeCount = await warRoom.read.warCount();
  console.log(`[${now()}] current warCount: ${beforeCount}`);
  console.log(`[${now()}] minBacking: ${formatUnits(minBacking, 6)} USDC, backing per pick: ${formatUnits(backAmount, 6)} USDC\n`);

  const results = [];

  // --- Create + back 10 wars ---
  for (let i = 0; i < COUNT; i++) {
    const s = scenarios[i % scenarios.length];
    const stock = STOCKS[s.stock];
    if (!stock) throw new Error(`Unknown stock ${s.stock} in deployment`);
    const bell = `${s.bell} [demo #${i + 1} ${now()}]`.slice(0, 200);
    const candidates = makeCandidates(s, i + 1);

    console.log(`\n=== War ${i + 1}/${COUNT}: ${s.stock} — ${s.bell} ===`);
    const createHash = await warRoom.write.createWar([
      stock,
      bell,
      BigInt(MINUTES * 60),
      0, // MockArena
      candidates,
    ]);
    const createRcpt = await waitTx(createHash, "createWar");
    // warId is the return value; derive from warCount-1 by reading after tx
    const warId = (await warRoom.read.warCount()) - 1n;
    console.log(`  warId: ${warId}`);

    // Back two different memes from the same wallet (real txs)
    const back1 = await warRoom.write.back([warId, 0n, backAmount]);
    await waitTx(back1, `back war ${warId} meme 0 (${formatUnits(backAmount, 6)} USDC)`);
    const back2 = await warRoom.write.back([warId, 1n, backAmount * 2n]);
    await waitTx(back2, `back war ${warId} meme 1 (${formatUnits(backAmount * 2n, 6)} USDC)`);

    const war = await warRoom.read.getWar([warId]);
    results.push({
      warId: warId.toString(),
      stock: s.stock,
      bell,
      createTx: createHash,
      closeAt: Number(war.closesAt),
      closeAtIso: new Date(Number(war.closesAt) * 1000).toISOString(),
    });
    console.log(`  closesAt: ${results.at(-1).closeAtIso}`);
  }

  // --- Wait for wars to close, then settle + claim ---
  console.log(`\n[${now()}] All ${COUNT} wars created and backed. Waiting for close...`);
  for (const r of results) {
    const warId = BigInt(r.warId);
    for (;;) {
      const block = await publicClient.getBlock();
      const war = await warRoom.read.getWar([warId]);
      const remaining = Number(war.closesAt) - Number(block.timestamp);
      if (remaining <= 0) break;
      const waitSec = Math.min(remaining + 2, 30);
      console.log(`[${now()}] war ${r.warId} closes in ${remaining}s (chain time). sleeping ${waitSec}s...`);
      await sleep(waitSec * 1000);
    }

    console.log(`\n=== Settle + claim war ${r.warId} ===`);
    const settleHash = await warRoom.write.settle([warId], { gas: 8_000_000n });
    await waitTx(settleHash, `settle war ${r.warId}`);
    r.settleTx = settleHash;

    const warAfter = await warRoom.read.getWar([warId]);
    r.settled = warAfter.settled;
    r.launched = warAfter.launched;
    r.winner = warAfter.winner;
    r.coin = warAfter.coin;
    r.coinsBought = warAfter.coinsBought.toString();
    console.log(`  settled=${warAfter.settled} launched=${warAfter.launched} winner=${warAfter.winner} coin=${warAfter.coin}`);

    const [coins, refund] = await warRoom.read.claimable([warId, account.address]);
    console.log(`  claimable: coins=${coins.toString()} refund=${formatUnits(refund, 6)} USDC`);
    if (coins > 0n || refund > 0n) {
      const claimHash = await warRoom.write.claim([warId]);
      await waitTx(claimHash, `claim war ${r.warId} (coins=${coins.toString()}, refund=${formatUnits(refund, 6)} USDC)`);
      r.claimTx = claimHash;
      r.claimedCoins = coins.toString();
      r.claimedRefund = refund.toString();
    } else {
      console.log("  nothing to claim");
    }
  }

  // --- Summary ---
  const afterCount = await warRoom.read.warCount();
  const usdcBal = await usdc.read.balanceOf([account.address]);
  const ethBalAfter = await publicClient.getBalance({ address: account.address });
  const summary = {
    wallet: account.address,
    chain: "base-sepolia",
    warRoom: WAR_ROOM,
    usdc: USDC,
    warsCreated: results.length,
    warCountBefore: beforeCount.toString(),
    warCountAfter: afterCount.toString(),
    usdcBalanceAfter: formatUnits(usdcBal, 6),
    ethBalanceAfter: formatUnits(ethBalAfter, 18),
    wars: results,
  };

  const outPath = path.join(root, "docs", "e2e-demo-result.json");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(summary, null, 2));

  console.log(`\n=== DONE ===`);
  console.log(`Wallet: ${account.address}`);
  console.log(`Wars created: ${results.length} (${beforeCount} -> ${afterCount})`);
  console.log(`USDC balance after: ${formatUnits(usdcBal, 6)} USDC`);
  console.log(`ETH balance after: ${formatUnits(ethBalAfter, 18)} ETH`);
  console.log(`Result saved: ${outPath}`);
  console.log(`\nWar IDs: ${results.map((r) => r.warId).join(", ")}`);
  console.log(`Basescan: https://sepolia.basescan.org/address/${account.address}`);
}

main().catch((e) => {
  console.error("\nERROR:", e?.shortMessage || e?.message || e);
  process.exit(1);
});
