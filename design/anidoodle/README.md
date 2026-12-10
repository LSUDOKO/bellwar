# Bellwar sticker cast (anidoodle)

The character stickers in `app/public/stickers/` (bellringer, bull-nvda, gladiator-aapl, rocket-tsla,
coin-bull, usdc-bag, arena-gong) are drawn in code with the anidoodle engine's rubber-hose kit.

- `cast.ts` holds all seven characters on one shared rig (noodle limbs, white gloves, pie-cut pupils).
- `sticker.py` adds the white die-cut border and drop shadow, crops, and writes WebP.

To rebuild:

1. `node ~/.claude/skills/anidoodle/engine/tools/scaffold.mjs art --still bellringer --format 1x1`, then `npm install` in `art/`.
2. Copy `cast.ts` to `art/src/canvas-core/`. For each name in Bellringer, Coin, Bag, Rocket, Gong, Bull, Apple, add
   `art/src/canvas-core/cast<Name>.ts` (`export { cast<Name> } from "./cast";`) and
   `art/src/hosts/page-cast<Name>.ts` (`import { cast<Name> } from "../canvas-core/cast"; import { mountFilm } from "./page"; mountFilm(cast<Name>);`).
3. `node tools/still.mjs cast<Name> --frame 0 --out out/cast<Name>.png` (renders are transparent PNGs).
4. `python3 sticker.py out/castBellringer.png=../app/public/stickers/bellringer.webp ...`
