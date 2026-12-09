"use client";
import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** A browser-only value: `server` during SSR/hydration, `get()` afterwards. No setState-in-effect. */
export function useClientValue<T>(get: () => T, server: T): T {
  return useSyncExternalStore(noop, get, () => server);
}

function subscribeClock(cb: () => void) {
  const t = setInterval(cb, 15_000);
  return () => clearInterval(t);
}
const minuteNow = () => Math.floor(Date.now() / 15_000) * 15_000;

/** Current time, refreshed every 15 s on the client; null on the server. */
export function useNow(): number | null {
  return useSyncExternalStore(subscribeClock, minuteNow, () => null);
}
