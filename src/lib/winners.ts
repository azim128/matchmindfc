import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { bnDate, toBn, weekStart } from "@/lib/format";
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
  kind: "week" | "round";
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

export async function getWinners(key: string, limit = 10): Promise<Winners | null> {
  let scope;
  let base: Omit<Winners, "complete" | "matchesTotal" | "matchesDone" | "rows" | "prize">;
  const url = `${siteUrl()}/w/${key}`;

  const week = /^week-(\d{4}-\d{2}-\d{2})$/.exec(key);
  if (week) {
    const start = new Date(`${week[1]}T00:00:00Z`);
    if (Number.isNaN(start.getTime()) || start.getUTCDay() !== 5) return null;
    const end = new Date(start.getTime() + 7 * DAY);
    const last = new Date(end.getTime() - DAY);
    scope = sql`m.kickoff_at >= ${start} and m.kickoff_at < ${end}`;
    base = {
      key,
      kind: "week",
      titleBn: "সাপ্তাহিক বিজয়ী",
      titleEn: "Weekly Winners",
      rangeBn: `${bnDate(start)} - ${bnDate(last)}`,
      rangeEn: `${enDay(start)} - ${enDay(last)}`,
      url,
    };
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
    prize =
      (
        await db.execute<{ title_bn: string }>(sql`
          select title_bn from prizes where period_type = 'week' and period_start <= ${week[1]}::date
           order by period_start desc limit 1`)
      ).rows[0]?.title_bn ?? null;
  }

  const c = counts.rows[0] ?? { total: 0, done: 0 };
  return { ...base, complete: c.total > 0 && c.done === c.total, matchesTotal: c.total, matchesDone: c.done, rows: rows.rows, prize };
}

/** Ready-to-paste Facebook caption. */
export function winnersCaption(w: Winners, { link = true } = {}) {
  const medal = ["🥇", "🥈", "🥉"];
  const head =
    w.kind === "week"
      ? `🏆 MatchMind ${w.complete ? "সাপ্তাহিক বিজয়ী" : "সাপ্তাহিক লিডারবোর্ড (এখন পর্যন্ত)"} | ${w.rangeBn}`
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
