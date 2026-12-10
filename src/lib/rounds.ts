import "server-only";
import { and, asc, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { db } from "@/db";
import { competitions, matches, predictions, prizes, rounds, sponsors, users } from "@/db/schema";
import { hydrate, matchSelect, type MatchView } from "@/lib/queries";

export type RoundView = {
  id: string;
  slug: string;
  titleBn: string;
  titleEn: string | null;
  subtitleBn: string | null;
  isFeatured: boolean;
  sponsorId: string | null;
  competition: { nameBn: string; nameEn: string; slug: string } | null;
  /** The batch prize, if one is set (Admin → পুরস্কার → ব্যাচ). */
  prize: { titleBn: string; sponsorName: string | null } | null;
  matches: MatchView[];
};

async function loadRounds(where?: ReturnType<typeof eq>): Promise<RoundView[]> {
  const rs = await db
    .select({
      id: rounds.id,
      slug: rounds.slug,
      titleBn: rounds.titleBn,
      titleEn: rounds.titleEn,
      subtitleBn: rounds.subtitleBn,
      isFeatured: rounds.isFeatured,
      sponsorId: rounds.sponsorId,
      sortOrder: rounds.sortOrder,
      compNameBn: competitions.nameBn,
      compNameEn: competitions.nameEn,
      compSlug: competitions.slug,
    })
    .from(rounds)
    .leftJoin(competitions, eq(competitions.id, rounds.competitionId))
    .where(where)
    .orderBy(desc(rounds.isFeatured), asc(rounds.sortOrder), desc(rounds.createdAt));
  if (!rs.length) return [];
  const ids = rs.map((r) => r.id);
  const [ms, ps] = await Promise.all([
    matchSelect().where(inArray(matches.roundId, ids)).orderBy(asc(matches.kickoffAt)),
    db
      .select({ roundId: prizes.roundId, titleBn: prizes.titleBn, sponsorName: sponsors.name })
      .from(prizes)
      .leftJoin(sponsors, eq(sponsors.id, prizes.sponsorId))
      .where(inArray(prizes.roundId, ids)),
  ]);
  return rs.map((r) => ({
    id: r.id,
    slug: r.slug,
    titleBn: r.titleBn,
    titleEn: r.titleEn,
    subtitleBn: r.subtitleBn,
    isFeatured: r.isFeatured,
    sponsorId: r.sponsorId,
    competition: r.compNameBn ? { nameBn: r.compNameBn, nameEn: r.compNameEn!, slug: r.compSlug! } : null,
    prize: (() => {
      const x = ps.find((q) => q.roundId === r.id);
      return x ? { titleBn: x.titleBn, sponsorName: x.sponsorName } : null;
    })(),
    matches: ms.filter((m) => m.roundId === r.id),
  }));
}

const hydrateRound = (r: RoundView): RoundView => ({ ...r, matches: r.matches.map(hydrate) });

/** Batches still worth showing: at least one match that hasn't finished, or kicked off in the last 6 hours. */
const activeCached = unstable_cache(
  async () => {
    const all = await loadRounds();
    const cutoff = Date.now() - 6 * 3600_000;
    return all.filter(
      (r) => r.matches.length > 0 && r.matches.some((m) => m.status !== "finished" || new Date(m.kickoffAt).getTime() > cutoff),
    );
  },
  ["active-rounds"],
  { revalidate: 60, tags: ["matches"] },
);
export const getActiveRounds = async () => (await activeCached()).map(hydrateRound);

export async function getRoundBySlug(slug: string) {
  const [r] = await loadRounds(eq(rounds.slug, slug));
  return r ?? null;
}

export async function getAllRoundsAdmin() {
  return loadRounds();
}

/** Points for one batch: only that batch's matches count. Same tie-breaks as the main leaderboard. */
export async function getRoundLeaderboard(roundId: string, limit = 20) {
  return db
    .select({
      userId: users.id,
      name: users.name,
      username: users.username,
      points: sql<number>`coalesce(sum(${predictions.points}), 0)::int`,
      exact: sql<number>`count(*) filter (where ${predictions.points} = 5)::int`,
      played: sql<number>`count(*)::int`,
    })
    .from(predictions)
    .innerJoin(users, eq(users.id, predictions.userId))
    .innerJoin(matches, eq(matches.id, predictions.matchId))
    .where(and(eq(matches.roundId, roundId), eq(users.isBanned, false), isNotNull(predictions.points)))
    .groupBy(users.id)
    .orderBy(
      desc(sql`coalesce(sum(${predictions.points}), 0)`),
      desc(sql`count(*) filter (where ${predictions.points} = 5)`),
      asc(users.createdAt),
    )
    .limit(limit);
}

/** How many different people predicted at least one match in the batch. */
export async function getRoundPlayerCount(roundId: string) {
  const res = await db.execute<{ n: number }>(sql`
    select count(distinct p.user_id)::int as n from predictions p join matches m on m.id = p.match_id where m.round_id = ${roundId}
  `);
  return res.rows[0]?.n ?? 0;
}
