import { readFileSync, writeFileSync } from "node:fs";
import { config } from "./config.ts";

type State = { rung: string[] };

export function loadState(): State {
  try {
    return JSON.parse(readFileSync(config.statePath, "utf8")) as State;
  } catch {
    return { rung: [] };
  }
}

export function saveState(s: State) {
  writeFileSync(config.statePath, JSON.stringify({ rung: s.rung.slice(-500) }, null, 2));
}
