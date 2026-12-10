import { weekStart } from "@/lib/format";

/** "/w/<key>" key for a week (default: the current one). */
export function weekKey(start = weekStart()) {
  return `week-${start.toISOString().slice(0, 10)}`;
}
