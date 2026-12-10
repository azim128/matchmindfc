import "server-only";
import { and, asc, desc, eq, ilike, or, sql } from "drizzle-orm";
import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/server";
import { db } from "@/db";
import {
  competitions,
  contactMessages,
  featuredVideos,
  matches,
  prizes,
  rounds,
  sponsorPlacements,
  sponsors,
  teams,
  users,
} from "@/db/schema";
import * as admin from "@/app/actions/admin";
import { getLeaderboard, getUserById } from "@/lib/queries";
import { siteUrl } from "@/lib/site";
import { syncResults } from "@/lib/auto-results";

// Admin tools for MatchMind Predictor. Every write goes through the same server actions the
// admin panel uses (validation, slugs, image upload, cache busting), called with a FormData.

type Out = { content: { type: "text"; text: string }[]; isError?: boolean };
const ok = (data: unknown): Out => ({ content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data, null, 2) }] });
const fail = (msg: string): Out => ({ content: [{ type: "text", text: msg }], isError: true });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const dhaka = (d: Date | string | null) =>
  d ? new Date(d).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }) + " (Dhaka)" : null;
/** "YYYY-MM-DD HH:mm" or ISO in Dhaka time → the "YYYY-MM-DDTHH:mm" the admin form sends. */
function kickoffInput(v: string) {
  const m = v.trim().match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})/);
  if (!m) throw new Error(`kickoff must look like "2026-12-20 01:00" (Bangladesh time), got "${v}"`);
  return `${m[1]}T${m[2]}:${m[3]}`;
}
const toDhakaInput = (d: Date) => new Date(d.getTime() + 6 * 3600_000).toISOString().slice(0, 16);

function form(values: Record<string, string | number | boolean | null | undefined | string[]>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) {
    if (v === undefined || v === null || v === false) continue;
    if (Array.isArray(v)) v.forEach((x) => f.append(k, x));
    else f.set(k, v === true ? "on" : String(v));
  }
  return f;
}

/** Download an image from a URL and attach it as the file field the admin actions expect. */
async function attachImage(f: FormData, field: string, url?: string | null) {
  if (!url) return;
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Could not download image (${res.status}) from ${url}`);
  const type = (res.headers.get("content-type") ?? "").split(";")[0].trim();
  if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(type)) throw new Error(`Image must be PNG, JPG, WEBP or SVG (got ${type || "unknown"})`);
  const blob = await res.blob();
  f.set(field, new File([blob], `upload.${type.split("/")[1].replace("svg+xml", "svg").replace("jpeg", "jpg")}`, { type }));
}

async function run(action: (p: unknown, f: FormData) => Promise<{ ok: boolean; error?: string | null; message?: string }>, f: FormData) {
  const r = await action(null, f);
  if (!r.ok) throw new Error(r.error ?? "failed");
  return r.message ?? "done";
}

// ---------- lookups: accept an id, slug, short name or name ----------

async function team(ref: string) {
  const q = ref.trim();
  const hit = await db.query.teams.findFirst({
    where: UUID.test(q) ? eq(teams.id, q) : or(ilike(teams.nameEn, q), ilike(teams.shortName, q), eq(teams.nameBn, q)),
  });
  if (hit) return hit;
  const fuzzy = await db.select().from(teams).where(or(ilike(teams.nameEn, `%${q}%`), ilike(teams.nameBn, `%${q}%`))).limit(5);
  if (fuzzy.length === 1) return fuzzy[0];
  throw new Error(fuzzy.length ? `Team "${ref}" is ambiguous: ${fuzzy.map((t) => t.nameEn).join(", ")}` : `No team "${ref}". Create it with create_team first.`);
}

async function competition(ref: string) {
  const q = ref.trim();
  const hit = await db.query.competitions.findFirst({
    where: UUID.test(q) ? eq(competitions.id, q) : or(ilike(competitions.slug, q), ilike(competitions.nameEn, q), eq(competitions.nameBn, q)),
  });
  if (!hit) throw new Error(`No league "${ref}". Known: ${(await db.select({ s: competitions.slug }).from(competitions)).map((c) => c.s).join(", ")}`);
  return hit;
}

async function match(ref: string) {
  const q = ref.trim();
  const hit = await db.query.matches.findFirst({ where: UUID.test(q) ? eq(matches.id, q) : eq(matches.slug, q) });
  if (!hit) throw new Error(`No match "${ref}" (use the id or slug from list_matches)`);
  return hit;
}

async function round(ref: string) {
  const q = ref.trim();
  const hit = await db.query.rounds.findFirst({ where: UUID.test(q) ? eq(rounds.id, q) : eq(rounds.slug, q) });
  if (!hit) throw new Error(`No batch "${ref}" (use the id or slug from list_batches)`);
  return hit;
}

async function sponsor(ref: string) {
  const q = ref.trim();
  const hit = await db.query.sponsors.findFirst({ where: UUID.test(q) ? eq(sponsors.id, q) : ilike(sponsors.name, q) });
  if (!hit) throw new Error(`No sponsor "${ref}"`);
  return hit;
}

async function matchRows(where?: ReturnType<typeof and>, order: "asc" | "desc" = "asc", limit = 50) {
  const rows = await db.execute<{
    id: string; slug: string; kickoff_at: string; status: string; home_score: number | null; away_score: number | null;
    is_featured: boolean; home: string; away: string; league: string; batch: string | null; predictions: number;
  }>(sql`
    select m.id, m.slug, m.kickoff_at, m.status, m.home_score, m.away_score, m.is_featured,
           ht.name_en as home, at.name_en as away, c.slug as league, r.slug as batch,
           (select count(*) from predictions p where p.match_id = m.id)::int as predictions
      from matches m
      join teams ht on ht.id = m.home_team_id
      join teams at on at.id = m.away_team_id
      join competitions c on c.id = m.competition_id
      left join rounds r on r.id = m.round_id
     ${where ? sql`where ${where}` : sql``}
     order by m.kickoff_at ${order === "asc" ? sql`asc` : sql`desc`}
     limit ${limit}`);
  return rows.rows.map((m) => ({
    id: m.id,
    slug: m.slug,
    match: `${m.home} vs ${m.away}`,
    league: m.league,
    kickoff: dhaka(m.kickoff_at),
    status: m.status,
    score: m.home_score === null ? null : `${m.home_score}-${m.away_score}`,
    featured: m.is_featured,
    batch: m.batch,
    predictions: m.predictions,
    url: `${siteUrl()}/match/${m.slug}`,
  }));
}

export function registerTools(server: McpServer) {
  // The SDK's generic overloads don't infer through this helper, so register through a plain signature.
  const register = server.registerTool.bind(server) as unknown as (
    name: string,
    config: Record<string, unknown>,
    cb: (args: Record<string, unknown>) => Promise<Out>,
  ) => void;
  const tool = <S extends z.ZodObject>(
    name: string,
    description: string,
    inputSchema: S,
    fn: (args: z.infer<S>) => Promise<unknown>,
    opts: { readOnly?: boolean; destructive?: boolean } = {},
  ) =>
    register(
      name,
      { title: name.replace(/_/g, " "), description, inputSchema, annotations: { readOnlyHint: !!opts.readOnly, destructiveHint: !!opts.destructive, openWorldHint: false } },
      async (args) => {
        try {
          return ok(await fn(args as z.infer<S>));
        } catch (e) {
          return fail((e as Error).message);
        }
      },
    );

  // ===================== Read =====================

  tool("get_overview", "Snapshot of MatchMind Predictor: player and prediction counts, upcoming matches, results waiting to be entered, new contact messages.", z.object({}), async () => {
    const r = await db.execute<Record<string, number>>(sql`
      select (select count(*) from users)::int as players,
             (select count(*) from users where created_at > now() - interval '24 hours')::int as new_players_24h,
             (select count(*) from predictions)::int as predictions,
             (select count(*) from predictions where created_at > now() - interval '24 hours')::int as predictions_24h,
             (select count(*) from matches where status = 'scheduled' and kickoff_at > now())::int as upcoming_matches,
             (select count(*) from matches where status in ('scheduled','live') and kickoff_at < now() - interval '105 minutes')::int as results_pending,
             (select count(*) from contact_messages where status = 'new')::int as new_messages,
             (select count(*) from events where type = 'share')::int as shares`);
    const pending = await matchRows(and(sql`m.status in ('scheduled','live')`, sql`m.kickoff_at < now() - interval '105 minutes'`), "asc", 20);
    return { site: siteUrl(), ...r.rows[0], results_waiting: pending.map((m) => ({ id: m.id, match: m.match, kickoff: m.kickoff })) };
  }, { readOnly: true });

  tool(
    "get_traffic",
    "Where visitors come from (Facebook, YouTube, Instagram, WhatsApp, Google, direct...): visits in the last N days (one per browser session), plus new players and predictions by each player's first-touch source.",
    z.object({ days: z.number().int().min(1).max(365).optional() }),
    async ({ days = 7 }) => {
      const since = new Date(Date.now() - days * 86400_000);
      const visits = await db.execute<{ source: string; visits: number }>(sql`
        select coalesce(platform, 'direct') as source, count(*)::int as visits from events where type = 'visit' and created_at >= ${since} group by 1 order by 2 desc`);
      const players = await db.execute<{ source: string; players: number; predictions: number }>(sql`
        select coalesce(u.ref_src, 'direct') as source, count(distinct u.id)::int as players, count(p.id)::int as predictions
          from users u left join predictions p on p.user_id = u.id and p.created_at >= ${since}
         where u.role <> 'admin' and u.created_at >= ${since} group by 1 order by 2 desc`);
      const byDay = await db.execute<{ day: string; visits: number }>(sql`
        select to_char(created_at at time zone 'Asia/Dhaka', 'YYYY-MM-DD') as day, count(*)::int as visits from events where type = 'visit' and created_at >= ${since} group by 1 order by 1`);
      return { days, visits_by_source: visits.rows, new_players_by_source: players.rows, visits_by_day: byDay.rows, tracking_links: ["?src=facebook", "?src=youtube", "?src=instagram"].map((q) => `${siteUrl()}/${q}`) };
    },
    { readOnly: true },
  );

  tool("list_leagues", "All leagues (competitions) with their slugs, used when creating matches and batches.", z.object({}), async () =>
    (await db.select().from(competitions).orderBy(asc(competitions.nameEn))).map((c) => ({ id: c.id, slug: c.slug, name_en: c.nameEn, name_bn: c.nameBn, has_logo: !!c.logoUrl })),
  { readOnly: true });

  tool("list_teams", "Teams, optionally filtered by a search word. Shows which teams still have no logo.", z.object({ search: z.string().optional(), missing_logo_only: z.boolean().optional() }), async ({ search, missing_logo_only }) => {
    const conds = [];
    if (search) conds.push(or(ilike(teams.nameEn, `%${search}%`), ilike(teams.nameBn, `%${search}%`), ilike(teams.shortName, `%${search}%`)));
    if (missing_logo_only) conds.push(sql`${teams.logoUrl} is null`);
    const rows = await db.select().from(teams).where(conds.length ? and(...conds) : undefined).orderBy(asc(teams.nameEn));
    return rows.map((t) => ({ id: t.id, name_en: t.nameEn, name_bn: t.nameBn, short: t.shortName, color: t.color, logo: t.logoUrl }));
  }, { readOnly: true });

  tool(
    "list_matches",
    "Matches with kickoff in Bangladesh time, status, score, batch and prediction count. which: upcoming (default), results_pending (kicked off, no result yet), finished, all.",
    z.object({ which: z.enum(["upcoming", "results_pending", "finished", "all"]).optional(), league: z.string().optional(), limit: z.number().int().min(1).max(200).optional() }),
    async ({ which = "upcoming", league, limit = 50 }) => {
      const conds = [];
      if (which === "upcoming") conds.push(sql`m.kickoff_at > now() - interval '3 hours'`, sql`m.status <> 'finished'`);
      if (which === "results_pending") conds.push(sql`m.status in ('scheduled','live')`, sql`m.kickoff_at < now() - interval '105 minutes'`);
      if (which === "finished") conds.push(sql`m.status = 'finished'`);
      if (league) conds.push(sql`m.competition_id = ${(await competition(league)).id}`);
      return matchRows(conds.length ? and(...conds) : undefined, which === "finished" || which === "all" ? "desc" : "asc", limit);
    },
    { readOnly: true },
  );

  tool("get_match", "One match in detail: teams, kickoff, status, score, preview text, video, sponsor, batch, and how fans predicted (home win / draw / away win, most picked scores).", z.object({ match: z.string().describe("match id or slug") }), async ({ match: ref }) => {
    const m = await match(ref);
    const [row] = await matchRows(sql`m.id = ${m.id}`);
    const split = await db.execute<{ outcome: string; n: number }>(sql`
      select case when home_score > away_score then 'home' when home_score < away_score then 'away' else 'draw' end as outcome, count(*)::int as n
        from predictions where match_id = ${m.id} group by 1`);
    const top = await db.execute<{ score: string; n: number }>(sql`
      select home_score || '-' || away_score as score, count(*)::int as n from predictions where match_id = ${m.id} group by 1 order by 2 desc limit 5`);
    return { ...row, preview_bn: m.previewBn, video_url: m.videoUrl, sponsor_id: m.sponsorId, kickoff_input: toDhakaInput(m.kickoffAt), fan_split: Object.fromEntries(split.rows.map((r) => [r.outcome, r.n])), top_scores: top.rows };
  }, { readOnly: true });

  tool("list_batches", "Prediction batches (rounds like 'UCL Night 6') with their matches.", z.object({}), async () => {
    const rs = await db.select().from(rounds).orderBy(asc(rounds.sortOrder), desc(rounds.createdAt));
    const out = [];
    for (const r of rs) {
      out.push({ id: r.id, slug: r.slug, title_bn: r.titleBn, title_en: r.titleEn, subtitle_bn: r.subtitleBn, featured: r.isFeatured, sort_order: r.sortOrder, url: `${siteUrl()}/r/${r.slug}`, matches: await matchRows(sql`m.round_id = ${r.id}`) });
    }
    return out;
  }, { readOnly: true });

  tool("get_leaderboard", "Leaderboard for this week (week starts Friday 6am Dhaka), this month, or all time.", z.object({ period: z.enum(["week", "month", "all"]).optional(), limit: z.number().int().min(1).max(50).optional() }), async ({ period = "week", limit = 20 }) => {
    const rows = (await getLeaderboard(period)).slice(0, limit);
    return rows.map((r, i) => ({ rank: i + 1, user_id: r.userId, name: r.name, username: r.username, points: r.points, exact_scores: r.exact, played: r.played }));
  }, { readOnly: true });

  tool("list_sponsors", "Sponsors with their slots and impression/click report.", z.object({}), async () => {
    const list = await db.select().from(sponsors).orderBy(asc(sponsors.name));
    const rep = await db.execute<{ sponsor_id: string; impressions: number; clicks: number }>(sql`
      select sponsor_id, count(*) filter (where type = 'sponsor_impression')::int as impressions, count(*) filter (where type = 'sponsor_click')::int as clicks
        from events where sponsor_id is not null group by 1`);
    const slots = await db.select().from(sponsorPlacements);
    const r = new Map(rep.rows.map((x) => [x.sponsor_id, x]));
    return list.map((s) => ({
      id: s.id, name: s.name, tagline_bn: s.taglineBn, link: s.linkUrl, active: s.isActive, logo: s.logoUrl,
      active_from: s.activeFrom, active_to: s.activeTo,
      slots: slots.filter((p) => p.sponsorId === s.id).map((p) => ({ id: p.id, slot: p.slot, match_id: p.matchId, priority: p.priority })),
      impressions: r.get(s.id)?.impressions ?? 0, clicks: r.get(s.id)?.clicks ?? 0,
    }));
  }, { readOnly: true });

  tool("list_prizes", "Batch, weekly and monthly prizes, newest first, with winner if chosen.", z.object({}), async () => {
    const list = await db.select().from(prizes).orderBy(desc(prizes.periodStart)).limit(30);
    return Promise.all(list.map(async (p) => ({ id: p.id, title_bn: p.titleBn, period: p.periodType, starts: p.periodStart, batch: p.roundId ? (await db.query.rounds.findFirst({ where: eq(rounds.id, p.roundId) }))?.slug ?? null : null, description_bn: p.descriptionBn, sponsor_id: p.sponsorId, winner: p.winnerUserId ? (await getUserById(p.winnerUserId))?.name ?? p.winnerUserId : null })));
  }, { readOnly: true });

  tool("list_videos", "Featured channel videos shown in the app.", z.object({}), async () =>
    (await db.select().from(featuredVideos).orderBy(asc(featuredVideos.sortOrder))).map((v) => ({ id: v.id, title_bn: v.titleBn, url: v.url, platform: v.platform, active: v.isActive, sort_order: v.sortOrder })),
  { readOnly: true });

  tool("list_messages", "Contact form messages (brand partnerships, problems, prize questions, feedback). status: new (default), done or all.", z.object({ status: z.enum(["new", "done", "all"]).optional() }), async ({ status = "new" }) =>
    (await db.select().from(contactMessages).where(status === "all" ? undefined : eq(contactMessages.status, status)).orderBy(desc(contactMessages.createdAt)).limit(100)).map((m) => ({
      id: m.id, kind: m.kind, name: m.name, contact: m.contact, company: m.company, message: m.message, status: m.status, received: dhaka(m.createdAt),
    })),
  { readOnly: true });

  tool("find_users", "Search players by name, username, email or phone. Returns up to 50, newest first.", z.object({ search: z.string().optional() }), async ({ search }) => {
    const q = search?.trim();
    const rows = await db.select().from(users)
      .where(q ? or(ilike(users.name, `%${q}%`), ilike(users.username, `%${q}%`), ilike(users.email, `%${q}%`), ilike(users.phone, `%${q}%`)) : undefined)
      .orderBy(desc(users.createdAt)).limit(50);
    const counts = rows.length ? await db.execute<{ user_id: string; n: number; pts: number }>(sql`select user_id, count(*)::int as n, coalesce(sum(points),0)::int as pts from predictions where user_id in ${rows.map((u) => u.id)} group by 1`) : { rows: [] };
    const c = new Map(counts.rows.map((x) => [x.user_id, x]));
    return rows.map((u) => ({ id: u.id, name: u.name, username: u.username, email: u.email, phone: u.phone, guest: u.isGuest, role: u.role, banned: u.isBanned, joined: dhaka(u.createdAt), predictions: c.get(u.id)?.n ?? 0, points: c.get(u.id)?.pts ?? 0 }));
  }, { readOnly: true });

  // ===================== Matches & results =====================

  tool(
    "create_match",
    "Add a match fans can predict. Teams and league can be given by name, short name, slug or id. kickoff is Bangladesh time, e.g. \"2026-12-20 01:30\".",
    z.object({
      league: z.string(), home: z.string(), away: z.string(), kickoff: z.string(),
      featured: z.boolean().optional(), preview_bn: z.string().optional(), video_url: z.string().url().optional(),
      batch: z.string().optional().describe("batch id or slug to put the match in"), sponsor: z.string().optional().describe("sponsor name or id"),
    }),
    async (a) => {
      const [c, h, w] = await Promise.all([competition(a.league), team(a.home), team(a.away)]);
      const kickoff = kickoffInput(a.kickoff);
      const f = form({
        competitionId: c.id, homeTeamId: h.id, awayTeamId: w.id, kickoff, isFeatured: a.featured, previewBn: a.preview_bn, videoUrl: a.video_url,
        roundId: a.batch ? (await round(a.batch)).id : undefined, sponsorId: a.sponsor ? (await sponsor(a.sponsor)).id : undefined, status: "scheduled",
      });
      await run(admin.upsertMatch, f);
      const [created] = await matchRows(and(sql`m.home_team_id = ${h.id}`, sql`m.away_team_id = ${w.id}`, sql`m.kickoff_at = ${new Date(`${kickoff}:00+06:00`)}`));
      return { created };
    },
  );

  tool(
    "update_match",
    "Change a match. Only the fields you pass change. status: scheduled, live or postponed (use set_result to finish). Pass batch \"none\" or sponsor \"none\" to remove.",
    z.object({
      match: z.string().describe("match id or slug"),
      league: z.string().optional(), home: z.string().optional(), away: z.string().optional(), kickoff: z.string().optional(),
      status: z.enum(["scheduled", "live", "postponed"]).optional(), featured: z.boolean().optional(),
      preview_bn: z.string().optional(), video_url: z.string().optional(), batch: z.string().optional(), sponsor: z.string().optional(),
    }),
    async (a) => {
      const m = await match(a.match);
      if (m.status === "finished" && a.status) throw new Error("This match is finished. Use set_result to correct the score.");
      const f = form({
        id: m.id,
        competitionId: a.league ? (await competition(a.league)).id : m.competitionId,
        homeTeamId: a.home ? (await team(a.home)).id : m.homeTeamId,
        awayTeamId: a.away ? (await team(a.away)).id : m.awayTeamId,
        kickoff: a.kickoff ? kickoffInput(a.kickoff) : toDhakaInput(m.kickoffAt),
        status: a.status ?? (m.status === "finished" ? undefined : m.status),
        isFeatured: a.featured ?? m.isFeatured,
        previewBn: a.preview_bn ?? m.previewBn,
        videoUrl: a.video_url ?? m.videoUrl,
        roundId: a.batch === "none" ? undefined : a.batch ? (await round(a.batch)).id : m.roundId,
        sponsorId: a.sponsor === "none" ? undefined : a.sponsor ? (await sponsor(a.sponsor)).id : m.sponsorId,
      });
      await run(admin.upsertMatch, f);
      if (m.status === "finished") await db.update(matches).set({ status: "finished" }).where(eq(matches.id, m.id));
      return { updated: (await matchRows(sql`m.id = ${m.id}`))[0] };
    },
  );

  tool(
    "set_result",
    "Enter or correct the final score (90 minutes + injury time) and recalculate every prediction's points: 5 exact, 3 right result and goal difference, 2 right result, 0 wrong.",
    z.object({ match: z.string().describe("match id or slug"), home: z.number().int().min(0).max(20), away: z.number().int().min(0).max(20) }),
    async ({ match: ref, home, away }) => {
      const m = await match(ref);
      if (m.kickoffAt > new Date()) throw new Error(`This match kicks off ${dhaka(m.kickoffAt)}; enter the result after it is played.`);
      return run(admin.setResult, form({ matchId: m.id, home, away }));
    },
  );

  tool(
    "sync_results",
    "Fetch scores from football-data.org now for matches that have kicked off (normally runs every 10 minutes by itself). Finished matches get their result and points; hand-entered results are never overwritten.",
    z.object({}),
    async () => syncResults({ force: true }),
  );

  tool(
    "delete_match",
    "Delete a match that nobody has predicted yet (for a wrong entry). Matches with predictions can't be deleted: set status postponed instead.",
    z.object({ match: z.string() }),
    async ({ match: ref }) => {
      const m = await match(ref);
      const [{ n }] = (await db.execute<{ n: number }>(sql`select count(*)::int as n from predictions where match_id = ${m.id}`)).rows;
      if (n > 0) throw new Error(`${n} fans already predicted this match. Set status "postponed" instead of deleting.`);
      await db.delete(sponsorPlacements).where(eq(sponsorPlacements.matchId, m.id));
      await db.delete(matches).where(eq(matches.id, m.id));
      const { revalidateTag } = await import("next/cache");
      revalidateTag("matches", { expire: 0 });
      return `Deleted ${m.slug}`;
    },
    { destructive: true },
  );

  // ===================== Batches =====================

  tool(
    "create_batch",
    "Create a prediction batch (one or more matches on one ticket), e.g. title_bn \"UCL নাইট ৬\", title_en \"UCL Night 6\". title_en appears on share images, so keep it English.",
    z.object({
      title_bn: z.string(), title_en: z.string().optional(), subtitle_bn: z.string().optional(), league: z.string().optional(),
      matches: z.array(z.string()).optional().describe("match ids or slugs"), featured: z.boolean().optional().describe("show big at the top of the home page"),
      sponsor: z.string().optional(), sort_order: z.number().int().optional(), slug: z.string().optional(),
    }),
    async (a) => {
      const matchIds = await Promise.all((a.matches ?? []).map(async (x) => (await match(x)).id));
      const f = form({
        titleBn: a.title_bn, titleEn: a.title_en, subtitleBn: a.subtitle_bn, slug: a.slug,
        competitionId: a.league ? (await competition(a.league)).id : undefined, sponsorId: a.sponsor ? (await sponsor(a.sponsor)).id : undefined,
        isFeatured: a.featured, sortOrder: a.sort_order ?? 0, matchIds,
      });
      await run(admin.upsertRound, f);
      const r = await db.query.rounds.findFirst({ where: eq(rounds.titleBn, a.title_bn), orderBy: desc(rounds.createdAt) });
      return { created: { id: r?.id, slug: r?.slug, url: r ? `${siteUrl()}/r/${r.slug}` : null, matches: matchIds.length } };
    },
  );

  tool(
    "update_batch",
    "Change a batch. Only fields you pass change. matches replaces the full match list; add_matches / remove_matches change it partly.",
    z.object({
      batch: z.string().describe("batch id or slug"), title_bn: z.string().optional(), title_en: z.string().optional(), subtitle_bn: z.string().optional(),
      league: z.string().optional(), featured: z.boolean().optional(), sponsor: z.string().optional(), sort_order: z.number().int().optional(),
      matches: z.array(z.string()).optional(), add_matches: z.array(z.string()).optional(), remove_matches: z.array(z.string()).optional(),
    }),
    async (a) => {
      const r = await round(a.batch);
      const current = (await db.select({ id: matches.id }).from(matches).where(eq(matches.roundId, r.id))).map((x) => x.id);
      let ids = a.matches ? await Promise.all(a.matches.map(async (x) => (await match(x)).id)) : current;
      if (a.add_matches) ids = [...new Set([...ids, ...(await Promise.all(a.add_matches.map(async (x) => (await match(x)).id)))])];
      if (a.remove_matches) {
        const drop = new Set(await Promise.all(a.remove_matches.map(async (x) => (await match(x)).id)));
        ids = ids.filter((x) => !drop.has(x));
      }
      const f = form({
        id: r.id, titleBn: a.title_bn ?? r.titleBn, titleEn: a.title_en ?? r.titleEn, subtitleBn: a.subtitle_bn ?? r.subtitleBn, slug: r.slug,
        competitionId: a.league ? (await competition(a.league)).id : r.competitionId, sponsorId: a.sponsor === "none" ? undefined : a.sponsor ? (await sponsor(a.sponsor)).id : r.sponsorId,
        isFeatured: a.featured ?? r.isFeatured, sortOrder: a.sort_order ?? r.sortOrder, matchIds: ids,
      });
      await run(admin.upsertRound, f);
      return { updated: r.slug, matches: ids.length, url: `${siteUrl()}/r/${r.slug}` };
    },
  );

  tool("delete_batch", "Delete a batch. Its matches and predictions stay; they just become standalone matches.", z.object({ batch: z.string() }), async ({ batch: ref }) => {
    const r = await round(ref);
    await db.update(matches).set({ roundId: null }).where(eq(matches.roundId, r.id));
    await db.delete(rounds).where(eq(rounds.id, r.id));
    const { revalidateTag } = await import("next/cache");
    revalidateTag("matches", { expire: 0 });
    return `Deleted batch ${r.slug}`;
  }, { destructive: true });

  // ===================== Teams & leagues =====================

  const teamFields = {
    name_bn: z.string().optional(), short_name: z.string().max(4).optional(), color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    logo_url: z.string().url().optional().describe("public PNG/JPG/WEBP/SVG link; it is downloaded and stored"), remove_logo: z.boolean().optional(),
  };

  tool("create_team", "Add a team. Bangla name and a 3-4 letter short name are required; logo_url is downloaded and stored.", z.object({ name_en: z.string(), ...teamFields, name_bn: z.string(), short_name: z.string().max(4) }), async (a) => {
    const f = form({ nameEn: a.name_en, nameBn: a.name_bn, shortName: a.short_name, color: a.color ?? "#22C55E" });
    await attachImage(f, "logo", a.logo_url);
    return run(admin.upsertTeam, f);
  });

  tool("update_team", "Change a team's names, colour or logo. Use this to upload team logos from a URL.", z.object({ team: z.string().describe("team name, short name or id"), name_en: z.string().optional(), ...teamFields }), async (a) => {
    const t = await team(a.team);
    const f = form({ id: t.id, nameEn: a.name_en ?? t.nameEn, nameBn: a.name_bn ?? t.nameBn, shortName: a.short_name ?? t.shortName, color: a.color ?? t.color, logoRemove: a.remove_logo ? "1" : undefined });
    await attachImage(f, "logo", a.logo_url);
    return run(admin.upsertTeam, f);
  });

  tool("upsert_league", "Create a league, or update it when the slug already exists.", z.object({ slug: z.string(), name_en: z.string(), name_bn: z.string(), logo_url: z.string().url().optional() }), async (a) => {
    const existing = await db.query.competitions.findFirst({ where: eq(competitions.slug, a.slug.toLowerCase()) });
    const f = form({ id: existing?.id, slug: a.slug, nameEn: a.name_en, nameBn: a.name_bn });
    await attachImage(f, "logo", a.logo_url);
    return run(admin.upsertCompetition, f);
  });

  // ===================== Sponsors, prizes, videos =====================

  tool(
    "upsert_sponsor",
    "Create a sponsor, or update it when `sponsor` (name or id) is given. Dates are YYYY-MM-DD in Bangladesh time.",
    z.object({
      sponsor: z.string().optional(), name: z.string().optional(), tagline_bn: z.string().optional(), link: z.string().url().optional(),
      logo_url: z.string().url().optional(), active: z.boolean().optional(), active_from: z.string().optional(), active_to: z.string().optional(),
    }),
    async (a) => {
      const s = a.sponsor ? await sponsor(a.sponsor) : null;
      if (!s && !a.name) throw new Error("name is required for a new sponsor");
      const day = (d: Date | null) => (d ? toDhakaInput(d).slice(0, 10) : undefined);
      const f = form({
        id: s?.id, name: a.name ?? s?.name, taglineBn: a.tagline_bn ?? s?.taglineBn, linkUrl: a.link ?? s?.linkUrl,
        isActive: a.active ?? s?.isActive ?? true, activeFrom: a.active_from ?? day(s?.activeFrom ?? null), activeTo: a.active_to ?? day(s?.activeTo ?? null),
      });
      await attachImage(f, "logo", a.logo_url);
      return run(admin.upsertSponsor, f);
    },
  );

  tool(
    "add_sponsor_slot",
    "Show a sponsor in a slot: header (Powered by on home), match (one match page; give match), share_card (footer of share images), prize (weekly prize card), post_predict (offer after predicting).",
    z.object({ sponsor: z.string(), slot: z.enum(["header", "match", "share_card", "prize", "post_predict"]), match: z.string().optional(), priority: z.number().int().optional() }),
    async (a) => run(admin.upsertPlacement, form({ sponsorId: (await sponsor(a.sponsor)).id, slot: a.slot, matchId: a.match ? (await match(a.match)).id : undefined, priority: a.priority ?? 0 })),
  );

  tool("remove_sponsor_slot", "Remove one sponsor slot (slot id from list_sponsors).", z.object({ slot_id: z.string().uuid() }), async ({ slot_id }) => {
    const r = await admin.deletePlacement(slot_id);
    if (!r.ok) throw new Error(r.error ?? "failed");
    return "Removed";
  }, { destructive: true });

  tool(
    "upsert_prize",
    "Create a prize for a batch (period 'round' + batch slug), a week or a month, or update one by id. A week/month date snaps to its start (Friday / the 1st). Set winner (user id from get_winners or get_leaderboard) when decided.",
    z.object({
      id: z.string().uuid().optional(), title_bn: z.string().optional(), period: z.enum(["round", "week", "month"]).optional(),
      batch: z.string().optional().describe("Batch slug, for period 'round'"), starts: z.string().optional().describe("YYYY-MM-DD, any day in the week or month"),
      description_bn: z.string().optional(), sponsor: z.string().optional(), winner_user_id: z.string().uuid().optional(), image_url: z.string().url().optional(),
    }),
    async (a) => {
      const p = a.id ? await db.query.prizes.findFirst({ where: eq(prizes.id, a.id) }) : null;
      if (a.id && !p) throw new Error("No prize with that id");
      const f = form({
        id: p?.id, titleBn: a.title_bn ?? p?.titleBn, periodType: a.period ?? p?.periodType ?? "round", periodStart: a.starts ?? p?.periodStart,
        roundId: a.batch ? (await db.query.rounds.findFirst({ where: eq(rounds.slug, a.batch) }))?.id ?? "missing" : p?.roundId,
        descriptionBn: a.description_bn ?? p?.descriptionBn, sponsorId: a.sponsor ? (await sponsor(a.sponsor)).id : p?.sponsorId, winnerUserId: a.winner_user_id ?? p?.winnerUserId,
      });
      await attachImage(f, "image", a.image_url);
      return run(admin.upsertPrize, f);
    },
  );

  tool(
    "upsert_video",
    "Feature a YouTube or Facebook video from the channel in the app, or update one by id.",
    z.object({ id: z.string().uuid().optional(), url: z.string().url().optional(), title_bn: z.string().optional(), thumbnail_url: z.string().url().optional(), sort_order: z.number().int().optional(), active: z.boolean().optional() }),
    async (a) => {
      const v = a.id ? await db.query.featuredVideos.findFirst({ where: eq(featuredVideos.id, a.id) }) : null;
      return run(admin.upsertVideo, form({ id: v?.id, url: a.url ?? v?.url, titleBn: a.title_bn ?? v?.titleBn, thumbnailUrl: a.thumbnail_url ?? v?.thumbnailUrl, sortOrder: a.sort_order ?? v?.sortOrder ?? 0, isActive: a.active ?? v?.isActive ?? true }));
    },
  );

  // ===================== Players & messages =====================

  tool("set_user_banned", "Ban or unban a player (banned players disappear from leaderboards and can't predict). Admins can't be banned.", z.object({ user_id: z.string().uuid(), banned: z.boolean() }), async ({ user_id, banned }) => {
    const u = await getUserById(user_id);
    if (!u) throw new Error("No such user");
    if (u.role === "admin") throw new Error("Admins can't be banned");
    const r = await admin.setBan(user_id, banned);
    if (!r.ok) throw new Error(r.error ?? "failed");
    return `${u.name} is now ${banned ? "banned" : "unbanned"}`;
  });

  tool("set_message_status", "Mark a contact message done (or new again).", z.object({ message_id: z.string().uuid(), status: z.enum(["new", "done"]) }), async ({ message_id, status }) => {
    const r = await admin.setMessageStatus(message_id, status);
    if (!r.ok) throw new Error(r.error ?? "failed");
    return `Marked ${status}`;
  });

}
