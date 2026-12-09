import "server-only";
import { functionBaseUrl } from "@neon/env";
import { getAppStats } from "@/lib/queries";

export type PublicStats = {
  users: number;
  predictions: number;
  predictions_7d?: number;
  active_players_7d?: number;
  shares?: number;
  source: "function" | "database";
};

/** Live numbers from the Neon Function "stats"; falls back to a direct query if it's unreachable. */
export async function getPublicStats(): Promise<PublicStats> {
  try {
    const res = await fetch(`${functionBaseUrl("stats")}/`, { next: { revalidate: 60 }, signal: AbortSignal.timeout(4000) });
    if (res.ok) return { ...(await res.json()), source: "function" };
  } catch {
    /* fall through */
  }
  const s = await getAppStats();
  return { ...s, source: "database" };
}
