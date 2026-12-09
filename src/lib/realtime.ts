import "server-only";
import { createRealtime, pgParam, rawSql } from "@neon/realtime/server";

// Neon Realtime (beta): live prediction split on the match page.
// `neon deploy` writes NEON_REALTIME_URL and NEON_REALTIME_SECRET. Only the URL reaches the browser.

export type SplitRow = { match_id: string; total: number; home_win: number; draw: number; away_win: number };

let rt: ReturnType<typeof createRealtime> | null = null;

export function realtimeConfigured() {
  return Boolean(process.env.NEON_REALTIME_URL && process.env.NEON_REALTIME_SECRET && process.env.DATABASE_URL);
}

function dbName() {
  try {
    return new URL(process.env.DATABASE_URL!).pathname.replace(/^\//, "") || "neondb";
  } catch {
    return "neondb";
  }
}

function realtime() {
  rt ??= createRealtime({ secret: process.env.NEON_REALTIME_SECRET!, db: dbName() });
  return rt;
}

/** Aggregate only: public, no user data. Keyed by match_id (the grouped column). */
export function splitQuery(matchId: string) {
  return rawSql<SplitRow>(
    `SELECT match_id,
            count(*)::int AS total,
            count(*) FILTER (WHERE home_score > away_score)::int AS home_win,
            count(*) FILTER (WHERE home_score = away_score)::int AS draw,
            count(*) FILTER (WHERE home_score < away_score)::int AS away_win
       FROM predictions WHERE match_id = $1::uuid GROUP BY match_id`,
    [pgParam.text("uuid", matchId)],
  );
}

export async function sealSplit(matchId: string) {
  if (!realtimeConfigured()) return null;
  try {
    return await realtime().seal({ query: splitQuery(matchId) });
  } catch (err) {
    console.error("[realtime] seal failed", err);
    return null;
  }
}

/** Browser WebSocket URL. The client needs wss:, so an https: URL from the API is converted. */
export const realtimeUrl = () => {
  const u = process.env.NEON_REALTIME_URL;
  return u ? u.replace(/^https:/, "wss:").replace(/^http:/, "ws:") : null;
};
