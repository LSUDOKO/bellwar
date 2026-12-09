#!/usr/bin/env bash
# Install Solidity dependencies (pinned versions).
set -euo pipefail
cd "$(dirname "$0")"
FORGE="${FORGE:-forge}"
"$FORGE" install foundry-rs/forge-std@v1.11.0 --no-git
"$FORGE" install OpenZeppelin/openzeppelin-contracts@v5.4.0 --no-git
