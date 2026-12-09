import "server-only";
import { revalidateTag } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { matches } from "@/db/schema";
import { setResultCore } from "@/lib/results";

/**
 * Automatic results from football-data.org.
 *
 * A match is checked from its kickoff until it is finished, and for one more hour after it
 * finished (to pick up score corrections). The scheduler calls this every 10 minutes; when no
 * match is in that window it returns without calling the API at all.
 * A score typed in by the admin is never overwritten.
 */

type FdTeam = { id: number; name: string | null; shortName: string | null; tla: string | null };
type FdScore = { home: number | null; away: number | null };
type FdMatch = {
  id: number;
  utcDate: string;
  status: string;
  homeTeam: FdTeam;
  awayTeam: FdTeam;
  score: { duration?: string; fullTime: FdScore; regularTime?: FdScore; extraTime?: FdScore; penalties?: FdScore };
};

type Candidate = {
  id: string;
  kickoff_at: string;
  status: "scheduled" | "live" | "finished" | "postponed";
  fd_id: number | null;
  synced_at: string | null;
  result_source: string | null;
  home_score: number | null;
  away_score: number | null;
  home_name: string;
  home_short: string;
  away_name: string;
  away_short: string;
};

export type SyncReport = {
  ok: boolean;
  reason?: string;
  checked: number;
  linked: number;
  live: number;
  finished: { match: string; score: string; predictions: number }[];
  unmatched: string[];
};

const STOP = new Set(["fc", "cf", "afc", "club", "de", "del", "da", "ac", "as", "ss", "ssc", "sc", "sv", "bv", "vfl", "the", "e", "calcio", "futbol", "football", "sport", "lisboa"]);
const ALIAS: Record<string, string> = {
  "inter milan": "internazionale milano",
  "bayern munich": "bayern munchen",
  "psv eindhoven": "psv",
  "paris saint germain": "paris saint germain",
  "manchester united": "manchester united",
  "atletico madrid": "atletico madrid",
};

function norm(s: string | null | undefined) {
  const base = (s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/ü/g, "u")
    .replace(/[^a-z ]+/g, " ")
    .split(" ")
    .filter((w) => w && !STOP.has(w))
    .join(" ");
  return ALIAS[base] ?? base;
}

/** 0 = no match, higher = more certain. */
function teamScore(name: string, short: string, t: FdTeam) {
  if (t.tla && short && t.tla.toUpperCase() === short.toUpperCase()) return 3;
  const ours = norm(name);
  const theirs = [norm(t.name), norm(t.shortName)].filter(Boolean);
  if (theirs.includes(ours)) return 3;
  // Whole-word subset either way ("porto" in "porto", "psv" in "psv eindhoven"), never substrings ("milan" in "milano").
  const words = (x: string) => new Set(x.split(" "));
  const subset = (a: string, b: string) => [...words(a)].every((w) => words(b).has(w));
  if (ours && theirs.some((x) => subset(x, ours) || subset(ours, x))) return 1;
  return 0;
}

/** The 90-minute score (prediction rules ignore extra time and penalties). */
function regularScore(s: FdMatch["score"]): FdScore | null {
  const r = s.regularTime;
  if (r && r.home !== null && r.away !== null) return r;
  const f = s.fullTime;
  if (f.home === null || f.away === null) return null;
  if (!s.duration || s.duration === "REGULAR") return f;
  const et = s.extraTime ?? { home: 0, away: 0 };
  const pen = s.duration === "PENALTY_SHOOTOUT" ? (s.penalties ?? { home: 0, away: 0 }) : { home: 0, away: 0 };
  return { home: f.home - (et.home ?? 0) - (pen.home ?? 0), away: f.away - (et.away ?? 0) - (pen.away ?? 0) };
}

const day = (d: Date) => d.toISOString().slice(0, 10);

export function autoResultsConfigured() {
  return Boolean(process.env.FOOTBALL_DATA_TOKEN);
}

export async function syncResults({ force = false } = {}): Promise<SyncReport> {
  const report: SyncReport = { ok: true, checked: 0, linked: 0, live: 0, finished: [], unmatched: [] };
  const token = process.env.FOOTBALL_DATA_TOKEN;
  if (!token) return { ...report, ok: false, reason: "FOOTBALL_DATA_TOKEN is not set" };

  const due = await db.execute<Candidate>(sql`
    select m.id, m.kickoff_at, m.status, m.fd_id, m.synced_at, m.result_source, m.home_score, m.away_score,
           h.name_en as home_name, h.short_name as home_short, a.name_en as away_name, a.short_name as away_short
      from matches m join teams h on h.id = m.home_team_id join teams a on a.id = m.away_team_id
     where m.kickoff_at <= now()
       and m.kickoff_at >= now() - interval '8 hours'
       and (m.status in ('scheduled', 'live')
            or (m.status = 'finished' and m.result_source = 'auto' and m.finished_at > now() - interval '1 hour'))`);
  const list = due.rows;
  report.checked = list.length;
  if (!list.length) return { ...report, reason: "no match in progress" };
  // The scheduled endpoint is public, so never hit the API more than once every 2 minutes.
  const fresh = list.every((m) => m.synced_at && Date.now() - new Date(m.synced_at).getTime() < 120_000);
  if (fresh && !force) return { ...report, reason: "checked less than 2 minutes ago" };

  const times = list.map((m) => new Date(m.kickoff_at).getTime());
  const from = day(new Date(Math.min(...times) - 86_400_000));
  const to = day(new Date(Math.max(...times) + 86_400_000));
  const res = await fetch(`https://api.football-data.org/v4/matches?dateFrom=${from}&dateTo=${to}`, {
    headers: { "X-Auth-Token": token },
    cache: "no-store",
  });
  if (!res.ok) return { ...report, ok: false, reason: `football-data.org ${res.status}: ${(await res.text()).slice(0, 200)}` };
  const api = ((await res.json()) as { matches?: FdMatch[] }).matches ?? [];

  let changed = false;
  for (const m of list) {
    const kickoff = new Date(m.kickoff_at).getTime();
    let fd = m.fd_id ? api.find((x) => x.id === m.fd_id) : undefined;
    if (!fd) {
      let best = 0;
      for (const x of api) {
        if (Math.abs(new Date(x.utcDate).getTime() - kickoff) > 3 * 3_600_000) continue;
        const h = teamScore(m.home_name, m.home_short, x.homeTeam);
        const a = teamScore(m.away_name, m.away_short, x.awayTeam);
        if (h && a && h + a > best) {
          best = h + a;
          fd = x;
        }
      }
      if (fd) report.linked++;
    }
    const label = `${m.home_name} vs ${m.away_name}`;
    if (!fd) {
      report.unmatched.push(label);
      continue;
    }

    const score = regularScore(fd.score);
    const base = { fdId: fd.id, syncedAt: new Date() };
    if (fd.status === "FINISHED" && score) {
      const same = m.status === "finished" && m.home_score === score.home && m.away_score === score.away;
      if (m.result_source === "admin" && m.status === "finished") {
        await db.update(matches).set(base).where(eq(matches.id, m.id));
      } else if (!same) {
        const n = await setResultCore(m.id, score.home!, score.away!, "auto");
        await db.update(matches).set(base).where(eq(matches.id, m.id));
        report.finished.push({ match: label, score: `${score.home}-${score.away}`, predictions: n });
        changed = true;
      } else {
        await db.update(matches).set(base).where(eq(matches.id, m.id));
      }
    } else if (["IN_PLAY", "PAUSED", "LIVE"].includes(fd.status) && m.status !== "finished") {
      const live = fd.score.fullTime;
      await db
        .update(matches)
        .set({ ...base, status: "live", homeScore: live.home ?? 0, awayScore: live.away ?? 0 })
        .where(and(eq(matches.id, m.id), sql`${matches.status} <> 'finished'`));
      report.live++;
      changed = changed || m.status !== "live" || m.home_score !== (live.home ?? 0) || m.away_score !== (live.away ?? 0);
    } else if (["POSTPONED", "SUSPENDED", "CANCELLED"].includes(fd.status) && m.status !== "finished") {
      await db.update(matches).set({ ...base, status: "postponed" }).where(eq(matches.id, m.id));
      changed = true;
    } else {
      await db.update(matches).set(base).where(eq(matches.id, m.id));
    }
  }

  if (changed) {
    revalidateTag("matches", { expire: 0 });
    revalidateTag("leaderboard", { expire: 0 });
  }
  return report;
}
