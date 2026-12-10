#!/usr/bin/env bash
# Deploy the Bellwar stack to Base Sepolia with the Foundry keystore account.
# Usage: bash scripts/deploy-sepolia.sh
# Optional env: OPERATOR (agent wallet, defaults to deployer), ETHERSCAN_API_KEY (adds --verify).
set -euo pipefail
cd "$(dirname "$0")/../contracts"
FORGE="$HOME/.config/.foundry/bin/forge"   # ~/.local/bin/forge is a different tool
ACCOUNT="${ACCOUNT:-bellwar-deployer}"
SENDER="${SENDER:-0x399792EbdbFb969c7E9775c5503f538adB6Cb6ED}"
RPC="${BASE_SEPOLIA_RPC_URL:-https://sepolia.base.org}"
VERIFY=()
[[ -n "${ETHERSCAN_API_KEY:-}" ]] && VERIFY=(--verify --verifier etherscan --chain 84532)

"$FORGE" script script/Deploy.s.sol --rpc-url "$RPC" \
  --account "$ACCOUNT" --sender "$SENDER" --broadcast "${VERIFY[@]}"
echo "Deployed. Addresses: contracts/broadcast/Deploy.s.sol/84532/run-latest.json"
