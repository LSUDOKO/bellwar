import { randomBytes } from "node:crypto";
import { hexToBytes, keccak256, bytesToHex, type Address, type Hex } from "viem";

/**
 * Finds a salt that gives a Clanker v5 token an address ending in 0xcccc (Clanker requires it).
 * Mirrors ClankerArena.predictToken: scoped = keccak(abi.encode(arena, salt)),
 * token = CREATE2(tokenDeployer, scoped, initCodeHash). About 65k tries on average.
 */
export function mineSalt(initCodeHash: Hex, tokenDeployer: Address, arena: Address): Hex {
  const scopedIn = new Uint8Array(64); // abi.encode(address, bytes32)
  scopedIn.set(hexToBytes(arena), 12);
  const salt = scopedIn.subarray(32);
  salt.set(randomBytes(24)); // random prefix: a salt already used for the same meme is never picked again
  const create2 = new Uint8Array(85);
  create2[0] = 0xff;
  create2.set(hexToBytes(tokenDeployer), 1);
  create2.set(hexToBytes(initCodeHash), 53);
  const view = new DataView(salt.buffer, salt.byteOffset + 24, 8);
  for (let i = 0n; ; i++) {
    view.setBigUint64(0, i);
    create2.set(keccak256(scopedIn, "bytes"), 21);
    const h = keccak256(create2, "bytes");
    if (h[30] === 0xcc && h[31] === 0xcc) return bytesToHex(salt);
  }
}
