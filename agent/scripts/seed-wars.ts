/**
 * Opens a hand-written set of testnet wars, each meme with a photo.
 * Run: doppler run -- npx tsx scripts/seed-wars.ts   (DRY_RUN=1 to print only)
 */
import { agentAddress, openWar } from "../src/chain.ts";
import { config } from "../src/config.ts";
import { imageUrl } from "../src/images.ts";
import type { Meme } from "../src/memes.ts";

type Seed = { stock: string; bell: string; hours: number; memes: [string, string, string, string][] };

const WARS: Seed[] = [
  { stock: "NVDAc", hours: 168, bell: "NVDA: GPU demand meets earnings week. Which meme wins the chip war?", memes: [
    ["Rent A GPU", "RENTGPU", "Every data center on earth is sold out. Your gaming PC is now a landlord.", "gpu-fans"],
    ["Silicon Bagholder", "SILIBAG", "Bought the top in chips. Holding until the heat death of the universe.", "memory-chips"],
    ["Fan Noise", "FANNOISE", "Ten thousand GPUs spinning up. That hum is the bull market anthem.", "gpu-rig"],
  ]},
  { stock: "TSLAc", hours: 150, bell: "TSLA: robotaxi hype vs delivery numbers. Pick a side before the bell.", memes: [
    ["Robotaxi Rider", "RBTAXI", "No driver, no wheel, no problem. Price target: orbit.", "rocket"],
    ["Charge Anxiety", "CHARGED", "Plugged in at 4%. Watching the chart instead of the battery.", "ev-charger"],
    ["Light Speed", "LITESPD", "Zero to overvalued in 2.1 seconds.", "light-car"],
  ]},
  { stock: "AAPLc", hours: 140, bell: "AAPL: new phone, same price, one more camera. Which meme takes the crown?", memes: [
    ["One More Apple", "ONEMORE", "One more thing: it is still a red fruit, and it still only goes up.", "red-apple"],
    ["Orchard Gang", "ORCHARD", "Planted one share years ago. Now I own the whole tree.", "apple-tree"],
    ["Earbud Down", "EARBUD", "Lost one earbud. Bought the stock to cope.", "phone-earbuds"],
  ]},
  { stock: "COINc", hours: 160, bell: "COIN: onchain volume is waking up on Base. Who rings the bell first?", memes: [
    ["Gas Fee Gold", "GASGOLD", "Fees so low on Base I minted a coin for my coffee.", "gold-coins"],
    ["Orange Swirl", "ORNGSWRL", "Hypnotised by the orange coin. Still not selling.", "bitcoin-swirl"],
    ["Node Runner", "NODERUN", "Running a node in my closet. Heating bill paid in memes.", "bitcoin-network"],
  ]},
  { stock: "ANTc", hours: 165, bell: "ANT: the market wants AI exposure. Bulls say breakthroughs, bears say compute bills.", memes: [
    ["Robot Overlord", "ROBOLORD", "Asked the robot to pick my stocks. It picked itself.", "robot-arm"],
    ["Compute Bill", "COMPUTE", "Every prompt costs a GPU-second. Every GPU-second costs a kidney.", "cpu"],
    ["Token Storm", "TOKSTORM", "A storm of tokens hits the timeline. Umbrella not included.", "purple-storm"],
  ]},
  { stock: "NVDAc", hours: 96, bell: "NVDA bulls vs bears: is the chip rally over, or just loading?", memes: [
    ["Silicon Bull", "SILBULL", "Horns up, chips up. This bull only eats wafers.", "bull-statue"],
    ["Hibernation Mode", "HIBERN", "Bears went to sleep in the dip. Wake me at the next ATH.", "black-bear"],
    ["Chart Glow", "CHRTGLOW", "The candles glow green in the dark. So do my eyes.", "chart-glow"],
  ]},
  { stock: "TSLAc", hours: 120, bell: "TSLA: the most memed stock on earth, now on Base. Meme war round two.", memes: [
    ["Moon Mission", "MOONMSN", "Skipped Mars. Going straight for the moon.", "golden-moon"],
    ["Red Candle Club", "REDCNDL", "Members only. Dress code: stop loss.", "red-chart"],
    ["Storm Chaser", "STRMCHSR", "Volatility is a storm. I brought a kite.", "purple-storm"],
  ]},
  { stock: "AAPLc", hours: 110, bell: "AAPL: a market cap so big it has its own weather. Back your meme.", memes: [
    ["Apple A Day", "APLADAY", "An apple a day keeps the bears away.", "apples"],
    ["Calculator App", "CALCAPP", "Did the math on my position. The calculator asked for a raise.", "calculator-cash"],
    ["Screen Time", "SCRNTIME", "Weekly screen time: 61 hours. All of it on one chart.", "phone"],
  ]},
  { stock: "COINc", hours: 130, bell: "COIN: crypto winter or Base summer? The memes decide.", memes: [
    ["Base Summer", "BASESUMR", "Sunscreen on. Gas fees off. Base summer is here.", "moon"],
    ["Grizzly Winter", "GRIZZLY", "Winter is coming and the bears brought snacks.", "grizzly"],
    ["Cash Is Trash", "CASHTRSH", "Fiat stacks make a great pillow. Terrible portfolio.", "cash-stack"],
  ]},
  { stock: "ANTc", hours: 100, bell: "ANT: four memes enter, one launches. Back the one you want on Base.", memes: [
    ["Chalkboard Era", "CHALKBRD", "Grandpa traded on a chalkboard. You trade memes on Base.", "exchange-board"],
    ["Data Bull", "DATABULL", "Trained on every bull run since 1929. Output: more bull.", "bull-statue"],
    ["Laptop Trader", "LAPTRADE", "Office: kitchen table. Strategy: vibes. Results: pending.", "chart-laptop"],
    ["Six Screens", "SIXSCRN", "One screen for charts, five for memes about the charts.", "chart-screens"],
  ]},
];

const creator = agentAddress() ?? "0x0000000000000000000000000000000000000001";
for (const w of WARS) {
  const stock = config.stockMap[w.stock];
  if (!stock) throw new Error(`${w.stock} is not in STOCKS`);
  const memes: Meme[] = w.memes.map(([name, symbol, caption, img]) => ({ name, symbol, caption, image: imageUrl(img) }));
  if (config.dryRun) {
    console.log(`[seed] dry run ${w.stock} ${w.hours}h: ${w.bell}`, memes.map((m) => `$${m.symbol}`).join(" "));
    continue;
  }
  const { warId, hash } = await openWar(stock, w.bell, memes, creator, w.hours * 60);
  console.log(`[seed] opened war #${warId} ${w.stock} (${w.hours}h) tx ${hash}`);
}
