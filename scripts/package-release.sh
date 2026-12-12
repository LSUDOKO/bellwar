#!/usr/bin/env bash
# Builds the release bundle: contract ABIs, deployment addresses and the changelog, zipped into release/.
# Usage: bash scripts/package-release.sh v1.0.0   (after `forge build` in contracts/)
set -euo pipefail
cd "$(dirname "$0")/.."
TAG="${1:?usage: package-release.sh <tag>}"
OUT="release/bellwar-$TAG"
rm -rf "$OUT" && mkdir -p "$OUT/abi"
for c in WarRoom LaunchRouter SeasonPoints MemeCoin MockUSDC MockStockToken MockArena ClankerArena O1Arena \
  StonksArena DopplerArena SentoArena BankrArena HydropumpArena BaseStonkArena; do
  node -e 'const a=require(process.argv[1]);process.stdout.write(JSON.stringify(a.abi,null,2))' \
    "$PWD/contracts/out/$c.sol/$c.json" > "$OUT/abi/$c.json"
done
cp deployments/*.json CHANGELOG.md LICENSE "$OUT/"
(cd release && rm -f "bellwar-$TAG.zip" && zip -qr "bellwar-$TAG.zip" "bellwar-$TAG")
echo "release/bellwar-$TAG.zip"
