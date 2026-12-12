/**
 * Deploys WarRoom v2 on Base Sepolia next to the live one, reusing the deployed USDC, LaunchRouter and SeasonPoints,
 * so test USDC, points and the registered arenas carry over and v1 wars stay readable and claimable.
 *
 *   doppler run -p bellwar -c dev -- env NODE_OPTIONS= FORGE_OUT=out-main npx tsx scripts/deploy-warroom-v2.ts
 *
 * The agent wallet deploys (Builder Code on every transaction), takes OPERATOR_ROLE and hands DEFAULT_ADMIN_ROLE to
 * the deployer. The two grants on LaunchRouter and SeasonPoints need their admin (the deployer keystore), so the
 * script prints them as cast commands.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { Attribution } from "ox/erc8021";
import { createWalletClient, encodeFunctionData, http, keccak256, parseAbi, toHex, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { publicClient } from "../src/chain.ts";
import { config } from "../src/config.ts";

if (config.chain.id !== 84532) throw new Error("deploy-warroom-v2 only runs on Base Sepolia");
if (!config.privateKey) throw new Error("AGENT_PRIVATE_KEY is not set");

const deploymentsPath = new URL("../../deployments/base-sepolia.json", import.meta.url);
const d = JSON.parse(readFileSync(deploymentsPath, "utf8"));
if (d.contracts.WarRoomV1) throw new Error(`v2 already deployed: ${d.contracts.WarRoom}`);
const art = JSON.parse(
  readFileSync(new URL(`../../contracts/${process.env.FORGE_OUT ?? "out"}/WarRoom.sol/WarRoom.json`, import.meta.url), "utf8"),
);
const { USDC, LaunchRouter, SeasonPoints, WarRoom: v1 } = d.contracts as Record<string, Address>;
const DEPLOYER = d.deployer as Address;
const suffix = Attribution.toDataSuffix({ codes: [config.builderCode] });

const account = privateKeyToAccount(config.privateKey);
const wallet = createWalletClient({ account, chain: config.chain, transport: http(config.rpcUrl), dataSuffix: suffix });
async function confirm(label: string, hash: Hex) {
  const r = await publicClient.waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw new Error(`${label} failed: ${hash}`);
  console.log(`${label}: ${hash}`);
  return r;
}

const deployed = await confirm("deploy WarRoom v2", await wallet.deployContract({
  abi: art.abi, bytecode: art.bytecode.object as Hex, args: [USDC, LaunchRouter, SeasonPoints, account.address],
}));
const room = deployed.contractAddress!;
d.contracts.WarRoomV1 = v1;
d.contracts.WarRoom = room;
d.warRoomV2Block = Number(deployed.blockNumber);
writeFileSync(deploymentsPath, JSON.stringify(d, null, 2) + "\n");
console.log(`WarRoom v2 ${room}`);

const role = (name: string) => keccak256(toHex(name));
const ADMIN = `0x${"0".repeat(64)}` as Hex;
await confirm("grant OPERATOR to agent", await wallet.writeContract({
  address: room, abi: art.abi, functionName: "grantRole", args: [role("OPERATOR_ROLE"), account.address],
}));
await confirm("grant DEFAULT_ADMIN to deployer", await wallet.writeContract({
  address: room, abi: art.abi, functionName: "grantRole", args: [ADMIN, DEPLOYER],
}));

const grant = parseAbi(["function grantRole(bytes32,address)"]);
const cmd = (to: Address, r: string) =>
  `~/.config/.foundry/bin/cast send ${to} ${encodeFunctionData({ abi: grant, functionName: "grantRole", args: [role(r), room] })}${suffix.slice(2)} --account bellwar-deployer --rpc-url https://sepolia.base.org`;
console.log(`\nRun these two from the deployer (LaunchRouter and SeasonPoints admin):\n${cmd(LaunchRouter, "LAUNCHER_ROLE")}\n${cmd(SeasonPoints, "AWARDER_ROLE")}`);
