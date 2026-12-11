import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { bnDate, dhakaParts, monthStart, toBn, weekStart } from "@/lib/format";
import { siteUrl } from "@/lib/site";
import { weekKey } from "@/lib/format-week";

/**
 * Top players for a week (Friday 06:00 to Friday 06:00, Dhaka) or for one batch.
 * Same order as the leaderboard: points, exact scores, matches played, earlier sign-up.
 * The admin account and banned players are left out.
 */

export type WinnerRow = { rank: number; userId: string; name: string; username: string; points: number; exact: number; played: number };
export type Winners = {
  key: string;
  kind: "week" | "month" | "all" | "round";
  titleBn: string;
  titleEn: string;
  rangeBn: string;
  rangeEn: string;
  /** Every match in scope has its result. */
  complete: boolean;
  matchesTotal: number;
  matchesDone: number;
  rows: WinnerRow[];
  prize: string | null;
  url: string;
};

const DAY = 86_400_000;
const enDay = (d: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short" }).format(d);

export { weekKey };

/** The last `n` weeks, newest first, as keys with a Bangla label. */
export function recentWeeks(n = 6) {
  const now = weekStart();
  return Array.from({ length: n }, (_, i) => {
    const start = new Date(now.getTime() - i * 7 * DAY);
    const end = new Date(start.getTime() + 6 * DAY);
    return { key: weekKey(start), label: `${i === 0 ? "এই সপ্তাহ" : i === 1 ? "গত সপ্তাহ" : `${toBn(i)} সপ্তাহ আগে`} (${bnDate(start)} - ${bnDate(end)})` };
  });
}

const BN_MONTH = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
const EN_MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Share key for a leaderboard tab: this week, this month (Dhaka time) or all time. */
export function periodKey(period: "week" | "month" | "all") {
  if (period === "week") return weekKey();
  if (period === "all") return "all";
  const p = dhakaParts(monthStart());
  return `month-${p.year}-${String(p.month).padStart(2, "0")}`;
}

export async function getWinners(key: string, limit = 10): Promise<Winners | null> {
  let scope;
  // When the period is still running the board can change, so it is never "final".
  let ended = true;
  let base: Omit<Winners, "complete" | "matchesTotal" | "matchesDone" | "rows" | "prize">;
  const url = `${siteUrl()}/w/${key}`;

  const week = /^week-(\d{4}-\d{2}-\d{2})$/.exec(key);
  if (week) {
    const start = new Date(`${week[1]}T00:00:00Z`);
    if (Number.isNaN(start.getTime()) || start.getUTCDay() !== 5) return null;
    const end = new Date(start.getTime() + 7 * DAY);
    const last = new Date(end.getTime() - DAY);
    scope = sql`m.kickoff_at >= ${start} and m.kickoff_at < ${end}`;
    ended = Date.now() >= end.getTime();
    base = {
      key,
      kind: "week",
      titleBn: "সাপ্তাহিক বিজয়ী",
      titleEn: "Weekly Winners",
      rangeBn: `${bnDate(start)} - ${bnDate(last)}`,
      rangeEn: `${enDay(start)} - ${enDay(last)}`,
      url,
    };
  } else if (/^month-\d{4}-\d{2}$/.test(key)) {
    const [y, mo] = key.slice(6).split("-").map(Number);
    if (mo < 1 || mo > 12) return null;
    const start = new Date(Date.UTC(y, mo - 1, 1, -6));
    const end = new Date(Date.UTC(y, mo, 1, -6));
    scope = sql`m.kickoff_at >= ${start} and m.kickoff_at < ${end}`;
    ended = Date.now() >= end.getTime();
    base = { key, kind: "month", titleBn: `${BN_MONTH[mo - 1]} মাসের সেরা`, titleEn: `${EN_MONTH[mo - 1]} Top 3`, rangeBn: `${BN_MONTH[mo - 1]} ${toBn(y)}`, rangeEn: `${EN_MONTH[mo - 1]} ${y}`, url };
  } else if (key === "all") {
    scope = sql`true`;
    ended = false;
    base = { key, kind: "all", titleBn: "সর্বকালের সেরা", titleEn: "All-Time Top 3", rangeBn: "", rangeEn: "", url };
  } else {
    const r = /^r-([a-z0-9-]{1,60})$/.exec(key);
    if (!r) return null;
    const round = (
      await db.execute<{ id: string; title_bn: string; title_en: string | null }>(sql`select id, title_bn, title_en from rounds where slug = ${r[1]}`)
    ).rows[0];
    if (!round) return null;
    scope = sql`m.round_id = ${round.id}`;
    const latin = round.title_en && /^[\x20-\x7E]+$/.test(round.title_en) ? round.title_en : null;
    base = { key, kind: "round", titleBn: round.title_bn, titleEn: latin ?? "Batch Winners", rangeBn: "", rangeEn: "", url };
  }

  const [counts, rows] = await Promise.all([
    db.execute<{ total: number; done: number }>(sql`
      select count(*)::int as total, count(*) filter (where m.status = 'finished')::int as done
        from matches m where ${scope} and m.status <> 'postponed'`),
    db.execute<WinnerRow>(sql`
      select rank() over (order by sum(p.points) desc, count(*) filter (where p.points = 5) desc, count(*) desc, u.created_at asc)::int as rank,
             u.id as "userId", u.name, u.username,
             sum(p.points)::int as points,
             count(*) filter (where p.points = 5)::int as exact,
             count(*)::int as played
        from predictions p
        join matches m on m.id = p.match_id
        join users u on u.id = p.user_id
       where ${scope} and p.points is not null and u.is_banned = false and u.role <> 'admin'
       group by u.id
       order by sum(p.points) desc, count(*) filter (where p.points = 5) desc, count(*) desc, u.created_at asc
       limit ${limit}`),
  ]);

  let prize: string | null = null;
  if (week) {
    prize = (await db.execute<{ title_bn: string }>(sql`select title_bn from prizes where period_type = 'week' and period_start = ${week[1]}::date limit 1`)).rows[0]?.title_bn ?? null;
  } else if (base.kind === "month") {
    prize = (await db.execute<{ title_bn: string }>(sql`select title_bn from prizes where period_type = 'month' and period_start = ${`${key.slice(6)}-01`}::date limit 1`)).rows[0]?.title_bn ?? null;
  } else if (base.kind === "round") {
    prize = (await db.execute<{ title_bn: string }>(sql`select p.title_bn from prizes p join rounds r on r.id = p.round_id where r.slug = ${key.slice(2)} limit 1`)).rows[0]?.title_bn ?? null;
  }

  const c = counts.rows[0] ?? { total: 0, done: 0 };
  return { ...base, complete: ended && c.total > 0 && c.done === c.total, matchesTotal: c.total, matchesDone: c.done, rows: rows.rows, prize };
}

/** Ready-to-paste Facebook caption. */
export function winnersCaption(w: Winners, { link = true } = {}) {
  const medal = ["🥇", "🥈", "🥉"];
  const head =
    w.kind === "week"
      ? `🏆 MatchMind ${w.complete ? "সাপ্তাহিক বিজয়ী" : "সাপ্তাহিক লিডারবোর্ড (এখন পর্যন্ত)"} | ${w.rangeBn}`
      : w.kind === "month"
        ? `🏆 MatchMind ${w.rangeBn}-এর ${w.complete ? "সেরা ৩" : "লিডারবোর্ড (এখন পর্যন্ত)"}`
        : w.kind === "all"
          ? "🏆 MatchMind সর্বকালের সেরা ৩"
          : `🏆 ${w.titleBn}: ${w.complete ? "বিজয়ী" : "এখন পর্যন্ত সেরা ৩"}`;
  const lines = w.rows.slice(0, 3).map((r, i) => `${medal[i]} ${r.name} (@${r.username}): ${toBn(r.points)} পয়েন্ট${i === 0 && w.prize && w.complete ? `, পাচ্ছে ${w.prize}` : ""}`);
  if (!link) return [head, ...lines, "অভিনন্দন! 🎉 তুমিও প্রেডিক্ট করো, ফ্রি 👉"].join("\n");
  return [
    head,
    "",
    ...lines,
    "",
    "অভিনন্দন! 🎉",
    "পরের ম্যাচে তুমিও প্রেডিক্ট করো, একদম ফ্রি:",
    `${w.url}?src=facebook`,
    "",
    "#MatchMindFC #FootballPrediction",
  ].join("\n");
}

export type PastCompetition = Winners & { endedAt: number };

/**
 * The last `n` finished competitions (batches whose matches are all over, and weeks that have ended),
 * newest first, each with its final ranking. Competitions nobody scored in are left out.
 */
export async function getPastCompetitions(n = 6): Promise<PastCompetition[]> {
  const rounds = await db.execute<{ slug: string; ended: Date }>(sql`
    select r.slug, max(m.kickoff_at) as ended
      from rounds r join matches m on m.round_id = r.id
     group by r.id
    having count(*) filter (where m.status not in ('finished', 'postponed')) = 0
       and count(*) filter (where m.status = 'finished') > 0
     order by max(m.kickoff_at) desc
     limit ${n}`);
  const now = weekStart();
  const weeks = Array.from({ length: n }, (_, i) => new Date(now.getTime() - (i + 1) * 7 * DAY));
  const candidates = [
    ...rounds.rows.map((r) => ({ key: `r-${r.slug}`, endedAt: new Date(r.ended).getTime() })),
    ...weeks.map((start) => ({ key: weekKey(start), endedAt: start.getTime() + 7 * DAY })),
  ];
  const all = await Promise.all(candidates.map(async (c) => {
    const w = await getWinners(c.key, 3);
    return w && w.rows.length ? { ...w, endedAt: c.endedAt } : null;
  }));
  return all.filter((w): w is PastCompetition => !!w).sort((a, b) => b.endedAt - a.endedAt).slice(0, n);
}
