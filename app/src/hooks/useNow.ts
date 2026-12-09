"use client";
import { useSyncExternalStore } from "react";

const TICK = 1000;
const subscribe = (cb: () => void) => {
  const t = setInterval(cb, TICK);
  return () => clearInterval(t);
};
// Rounded to the tick so the snapshot is stable between ticks.
const snapshot = () => Math.floor(Date.now() / TICK) * TICK;

/** Current time in ms, ticking every second. 0 on the server so prerendering stays deterministic. */
export function useNow() {
  return useSyncExternalStore(subscribe, snapshot, () => 0);
}
