#!/usr/bin/env bash
# Grant OPERATOR_ROLE on the Base Sepolia WarRoom to an agent wallet (signed by the deployer keystore).
# Usage: bash scripts/add-operator.sh 0xAGENT_ADDRESS [gas_eth]   (sends 0.01 ETH for gas by default; 0 to skip)
set -euo pipefail
AGENT="${1:?usage: add-operator.sh 0xAGENT_ADDRESS [gas_eth]}"
GAS_ETH="${2:-0.01}"
[[ "$AGENT" =~ ^0x[0-9a-fA-F]{40}$ ]] || { echo "Not an address: $AGENT"; exit 1; }
ACCOUNT="${ACCOUNT:-bellwar-deployer}"
RPC="${BASE_SEPOLIA_RPC_URL:-https://sepolia.base.org}"
WAR_ROOM=${WAR_ROOM:-0xd6426dF00eB0Acd30251763eb55d4Cf20058Fa1C}
ROLE=$(cast call "$WAR_ROOM" "OPERATOR_ROLE()(bytes32)" --rpc-url "$RPC")
cast send "$WAR_ROOM" "grantRole(bytes32,address)" "$ROLE" "$AGENT" --account "$ACCOUNT" --rpc-url "$RPC"
echo "Operator now: $(cast call "$WAR_ROOM" "hasRole(bytes32,address)(bool)" "$ROLE" "$AGENT" --rpc-url "$RPC")"
if [[ "$GAS_ETH" != "0" ]]; then
  cast send "$AGENT" --value "${GAS_ETH}ether" --account "$ACCOUNT" --rpc-url "$RPC"
  echo "Agent balance: $(cast balance "$AGENT" --ether --rpc-url "$RPC") ETH"
fi
