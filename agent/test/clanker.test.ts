import { test } from "node:test";
import assert from "node:assert/strict";
import { encodeAbiParameters, getContractAddress, keccak256 } from "viem";
import { mineSalt } from "../src/clanker.ts";

test("mined salt gives a token address ending in cccc, same as the contract computes it", () => {
  const hash = keccak256("0x1234");
  const deployer = "0xc25FfE6374EdcCb5bFCcA3b9684046a426AbCE6A";
  const arena = "0x5991A2dF15A8F6A256D3Ec51E99254Cd3fb576A9";
  const salt = mineSalt(hash, deployer, arena);
  const scoped = keccak256(encodeAbiParameters([{ type: "address" }, { type: "bytes32" }], [arena, salt]));
  const token = getContractAddress({ opcode: "CREATE2", from: deployer, salt: scoped, bytecodeHash: hash });
  assert.match(token, /cccc$/i);
  assert.notEqual(mineSalt(hash, deployer, arena), salt, "random start: a second mine picks a new salt");
});
