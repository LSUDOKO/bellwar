#!/usr/bin/env bash
# Bridge ETH from Ethereum Sepolia to Base Sepolia via Base's official L1StandardBridge.
# Usage: bash scripts/bridge-sepolia.sh [amount_in_eth]   (default 0.25)
set -euo pipefail
AMOUNT="${1:-0.25}"
ACCOUNT="${ACCOUNT:-bellwar-deployer}"
BRIDGE=0xfd0Bf71F60660E2f608ed56e1659C450eB113120   # docs.base.org: Base Sepolia L1StandardBridge
L1_RPC=https://ethereum-sepolia-rpc.publicnode.com

echo "Keystore '$ACCOUNT' address (enter your keystore password):"
cast wallet address --account "$ACCOUNT"
read -rp "Is that the wallet you funded? Bridge ${AMOUNT} ETH to Base Sepolia? [y/N] " ok
[[ "$ok" == "y" || "$ok" == "Y" ]] || { echo "Cancelled."; exit 1; }

cast send "$BRIDGE" "depositETH(uint32,bytes)" 200000 0x \
  --value "${AMOUNT}ether" --account "$ACCOUNT" --rpc-url "$L1_RPC"
echo "Sent. Funds arrive on Base Sepolia in a few minutes."
