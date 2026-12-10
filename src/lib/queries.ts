import "server-only";
import { and, asc, desc, eq, gte, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { unstable_cache } from "next/cache";
import { db } from "@/db";
import {
  competitions,
  featuredVideos,
  matches,
  predictions,
  prizes,
  sponsorPlacements,
  sponsors,
  teams,
  users,
} from "@/db/schema";
import { monthStart, weekStart } from "@/lib/format";

const home = alias(teams, "home");
const away = alias(teams, "away");

export type MatchView = {
  id: string;
  slug: string;
  kickoffAt: Date;
  status: "scheduled" | "live" | "finished" | "postponed";
  homeScore: number | null;
  awayScore: number | null;
  isFeatured: boolean;
  videoUrl: string | null;
  previewBn: string | null;
  sponsorId: string | null;
  roundId: string | null;
  resultVersion: number;
  resultSource: string | null;
  competition: { id: string; slug: string; nameBn: string; nameEn: string; logoUrl: string | null };
  home: { id: string; nameEn: string; nameBn: string; shortName: string; logoUrl: string | null; color: string };
  away: { id: string; nameEn: string; nameBn: string; shortName: string; logoUrl: string | null; color: string };
};

const teamCols = (t: typeof home | typeof away) => ({
  id: t.id,
  nameEn: t.nameEn,
  nameBn: t.nameBn,
  shortName: t.shortName,
  logoUrl: t.logoUrl,
  color: t.color,
});

export function matchSelect() {
  return db
    .select({
      id: matches.id,
      slug: matches.slug,
      kickoffAt: matches.kickoffAt,
      status: matches.status,
      homeScore: matches.homeScore,
      awayScore: matches.awayScore,
      isFeatured: matches.isFeatured,
      videoUrl: matches.videoUrl,
      previewBn: matches.previewBn,
      sponsorId: matches.sponsorId,
      roundId: matches.roundId,
      resultVersion: matches.resultVersion,
      resultSource: matches.resultSource,
      competition: {
        id: competitions.id,
        slug: competitions.slug,
        nameBn: competitions.nameBn,
        nameEn: competitions.nameEn,
        logoUrl: competitions.logoUrl,
      },
      home: teamCols(home),
      away: teamCols(away),
    })
    .from(matches)
    .innerJoin(competitions, eq(competitions.id, matches.competitionId))
    .innerJoin(home, eq(home.id, matches.homeTeamId))
    .innerJoin(away, eq(away.id, matches.awayTeamId));
}

/** Upcoming + today's matches (from 3h ago), cached 60s, busted by tag "matches". */
const upcomingCached = unstable_cache(
  async (): Promise<MatchView[]> => {
    const since = new Date(Date.now() - 3 * 3600_000);
    return matchSelect()
      .where(and(gte(matches.kickoffAt, since), inArray(matches.status, ["scheduled", "live", "postponed"])))
      .orderBy(desc(matches.isFeatured), asc(matches.kickoffAt))
      .limit(40);
  },
  ["upcoming-matches"],
  { revalidate: 60, tags: ["matches"] },
);

const recentCached = unstable_cache(
  async (): Promise<MatchView[]> =>
    matchSelect().where(eq(matches.status, "finished")).orderBy(desc(matches.kickoffAt)).limit(6),
  ["recent-results"],
  { revalidate: 60, tags: ["matches"] },
);

// unstable_cache returns JSON, so Dates come back as strings.
export const hydrate = (m: MatchView): MatchView => ({ ...m, kickoffAt: new Date(m.kickoffAt) });
export const getUpcomingMatches = async () => (await upcomingCached()).map(hydrate);
export const getRecentResults = async () => (await recentCached()).map(hydrate);

export async function getMatchBySlug(slug: string) {
  const [m] = await matchSelect().where(eq(matches.slug, slug)).limit(1);
  return m ?? null;
}

export async function getMatchById(id: string) {
  const [m] = await matchSelect().where(eq(matches.id, id)).limit(1);
  return m ?? null;
}

export async function getAllMatchesAdmin() {
  return matchSelect().orderBy(desc(matches.kickoffAt)).limit(200);
}

export const getCompetitions = unstable_cache(
  async () => db.select().from(competitions).orderBy(asc(competitions.nameEn)),
  ["competitions"],
  { revalidate: 300, tags: ["teams"] },
);

export async function getUserPrediction(userId: string, matchId: string) {
  return (await db.query.predictions.findFirst({
    where: and(eq(predictions.userId, userId), eq(predictions.matchId, matchId)),
  })) ?? null;
}

export async function getUserPredictionsForMatches(userId: string, matchIds: string[]) {
  if (!matchIds.length) return new Map<string, typeof predictions.$inferSelect>();
  const rows = await db
    .select()
    .from(predictions)
    .where(and(eq(predictions.userId, userId), inArray(predictions.matchId, matchIds)));
  return new Map(rows.map((r) => [r.matchId, r]));
}

export async function getMatchSplit(matchId: string) {
  const [r] = await db
    .select({
      total: sql<number>`count(*)::int`,
      homeWin: sql<number>`count(*) filter (where ${predictions.homeScore} > ${predictions.awayScore})::int`,
      draw: sql<number>`count(*) filter (where ${predictions.homeScore} = ${predictions.awayScore})::int`,
      awayWin: sql<number>`count(*) filter (where ${predictions.homeScore} < ${predictions.awayScore})::int`,
    })
    .from(predictions)
    .where(eq(predictions.matchId, matchId));
  return r ?? { total: 0, homeWin: 0, draw: 0, awayWin: 0 };
}

/** Shared prediction page data. */
export async function getSharedPrediction(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [p] = await db
    .select({
      id: predictions.id,
      homeScore: predictions.homeScore,
      awayScore: predictions.awayScore,
      points: predictions.points,
      createdAt: predictions.createdAt,
      matchId: predictions.matchId,
      user: { id: users.id, name: users.name, username: users.username, image: users.image },
    })
    .from(predictions)
    .innerJoin(users, eq(users.id, predictions.userId))
    .where(eq(predictions.id, id))
    .limit(1);
  if (!p) return null;
  const match = await getMatchById(p.matchId);
  if (!match) return null;
  return { ...p, match };
}

export type Period = "week" | "month" | "all";

function periodStart(period: Period) {
  if (period === "week") return weekStart();
  if (period === "month") return monthStart();
  return null;
}

/**
 * Leaderboard: SUM(points) over finished matches whose kickoff is in the period.
 * Ties: more exact scores, then more matches predicted, then earlier sign-up.
 */
async function leaderboardQuery(period: Period, limit = 50) {
  const start = periodStart(period);
  const conds = [eq(users.isBanned, false), sql`${predictions.points} is not null`];
  if (start) conds.push(gte(matches.kickoffAt, start));
  return db
    .select({
      userId: users.id,
      name: users.name,
      username: users.username,
      image: users.image,
      points: sql<number>`coalesce(sum(${predictions.points}), 0)::int`,
      exact: sql<number>`count(*) filter (where ${predictions.points} = 5)::int`,
      played: sql<number>`count(*)::int`,
      createdAt: users.createdAt,
    })
    .from(predictions)
    .innerJoin(users, eq(users.id, predictions.userId))
    .innerJoin(matches, eq(matches.id, predictions.matchId))
    .where(and(...conds))
    .groupBy(users.id)
    .orderBy(
      desc(sql`coalesce(sum(${predictions.points}), 0)`),
      desc(sql`count(*) filter (where ${predictions.points} = 5)`),
      desc(sql`count(*)`),
      asc(users.createdAt),
    )
    .limit(limit);
}

export const getLeaderboard = unstable_cache(
  async (period: Period) => leaderboardQuery(period),
  ["leaderboard"],
  { revalidate: 60, tags: ["leaderboard"] },
);

/** Rank of one user in the all-time board (1-based), or null when no points yet. */
export async function getUserRank(userId: string) {
  const res = await db.execute<{ rank: number; points: number; exact: number; played: number }>(sql`
    with s as (
      select p.user_id,
             sum(p.points)::int as points,
             count(*) filter (where p.points = 5)::int as exact,
             count(*)::int as played,
             u.created_at
        from predictions p join users u on u.id = p.user_id
       where p.points is not null and u.is_banned = false
       group by p.user_id, u.created_at
    ), r as (
      select user_id, points, exact, played,
             rank() over (order by points desc, exact desc, played desc, created_at asc)::int as rank
        from s
    )
    select rank, points, exact, played from r where user_id = ${userId}
  `);
  return res.rows[0] ?? null;
}

export async function getUserPredictionsList(userId: string, limit = 100) {
  const rows = await db
    .select({ p: predictions, matchId: predictions.matchId })
    .from(predictions)
    .where(eq(predictions.userId, userId))
    .orderBy(desc(predictions.createdAt))
    .limit(limit);
  const ms = await Promise.all(rows.map((r) => getMatchById(r.matchId)));
  return rows.map((r, i) => ({ ...r.p, match: ms[i]! })).filter((r) => r.match);
}

export async function getUserById(id: string) {
  return (await db.query.users.findFirst({ where: eq(users.id, id) })) ?? null;
}

export async function getUserByUsername(username: string) {
  return (await db.query.users.findFirst({ where: eq(users.username, username) })) ?? null;
}

// ---------- Sponsors & videos ----------

export type SponsorView = { id: string; name: string; logoUrl: string | null; linkUrl: string | null; taglineBn: string | null };

/** Active sponsor for a slot (optionally for a match). Falls back to null → MatchMind's own promo. */
export async function getSponsorForSlot(
  slot: "header" | "match" | "share_card" | "prize" | "post_predict",
  matchId?: string,
): Promise<SponsorView | null> {
  const now = new Date();
  const [row] = await db
    .select({ id: sponsors.id, name: sponsors.name, logoUrl: sponsors.logoUrl, linkUrl: sponsors.linkUrl, taglineBn: sponsors.taglineBn })
    .from(sponsorPlacements)
    .innerJoin(sponsors, eq(sponsors.id, sponsorPlacements.sponsorId))
    .where(
      and(
        eq(sponsorPlacements.slot, slot),
        eq(sponsors.isActive, true),
        or(isNull(sponsors.activeFrom), lte(sponsors.activeFrom, now)),
        or(isNull(sponsors.activeTo), gte(sponsors.activeTo, now)),
        matchId ? or(isNull(sponsorPlacements.matchId), eq(sponsorPlacements.matchId, matchId)) : isNull(sponsorPlacements.matchId),
      ),
    )
    .orderBy(
      matchId ? desc(sql`(${sponsorPlacements.matchId} is not null)`) : desc(sponsorPlacements.priority),
      desc(sponsorPlacements.priority),
    )
    .limit(1);
  return row ?? null;
}

export async function getMatchSponsor(matchId: string, sponsorId: string | null) {
  if (sponsorId) {
    const s = await db.query.sponsors.findFirst({ where: and(eq(sponsors.id, sponsorId), eq(sponsors.isActive, true)) });
    if (s) return { id: s.id, name: s.name, logoUrl: s.logoUrl, linkUrl: s.linkUrl, taglineBn: s.taglineBn };
  }
  return getSponsorForSlot("match", matchId);
}

export const getFeaturedVideos = unstable_cache(
  async () =>
    db.select().from(featuredVideos).where(eq(featuredVideos.isActive, true)).orderBy(asc(featuredVideos.sortOrder)).limit(8),
  ["featured-videos"],
  { revalidate: 120, tags: ["videos"] },
);

export async function getCurrentPrize(periodType: "week" | "month" = "week") {
  // Stored as the period's first calendar day: the Friday of the week, the 1st of the month (Dhaka).
  const day =
    periodType === "week"
      ? weekStart().toISOString().slice(0, 10)
      : new Date(monthStart().getTime() + 6 * 3600_000).toISOString().slice(0, 10);
  const [p] = await db
    .select({ prize: prizes, sponsor: { id: sponsors.id, name: sponsors.name, linkUrl: sponsors.linkUrl, logoUrl: sponsors.logoUrl } })
    .from(prizes)
    .leftJoin(sponsors, eq(sponsors.id, prizes.sponsorId))
    // Only a prize set for exactly this week/month (an old one must not roll over into the next).
    .where(and(eq(prizes.periodType, periodType), eq(prizes.periodStart, day)))
    .orderBy(desc(prizes.periodStart))
    .limit(1);
  return p ?? null;
}

export const getAppStats = unstable_cache(
  async () => {
    const res = await db.execute<{ users: number; predictions: number }>(
      sql`select (select count(*) from users)::int as users, (select count(*) from predictions)::int as predictions`,
    );
    return res.rows[0] ?? { users: 0, predictions: 0 };
  },
  ["app-stats"],
  { revalidate: 300 },
);
