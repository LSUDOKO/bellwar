#!/usr/bin/env bash
# Grant OPERATOR_ROLE on the Base Sepolia WarRoom to an agent wallet (signed by the deployer keystore).
# Usage: bash scripts/add-operator.sh 0xAGENT_ADDRESS
set -euo pipefail
AGENT="${1:?usage: add-operator.sh 0xAGENT_ADDRESS}"
[[ "$AGENT" =~ ^0x[0-9a-fA-F]{40}$ ]] || { echo "Not an address: $AGENT"; exit 1; }
ACCOUNT="${ACCOUNT:-bellwar-deployer}"
RPC="${BASE_SEPOLIA_RPC_URL:-https://sepolia.base.org}"
WAR_ROOM=0x0913649F0Da44608d68C8c6B2120eeD32BD588A9
ROLE=$(cast call "$WAR_ROOM" "OPERATOR_ROLE()(bytes32)" --rpc-url "$RPC")
cast send "$WAR_ROOM" "grantRole(bytes32,address)" "$ROLE" "$AGENT" --account "$ACCOUNT" --rpc-url "$RPC"
echo "Operator now: $(cast call "$WAR_ROOM" "hasRole(bytes32,address)(bool)" "$ROLE" "$AGENT" --rpc-url "$RPC")"
