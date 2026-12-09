import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { toBn } from "@/lib/format";
import { weekStart } from "@/lib/format";

export default async function AdminHome() {
  const ws = weekStart();
  const [totals, shares, pending, inbox, traffic] = await Promise.all([
    db.execute<{ users: number; today: number; week_preds: number; guests: number; referred: number }>(sql`
      select (select count(*) from users)::int as users,
             (select count(*) from users where created_at >= date_trunc('day', now() at time zone 'Asia/Dhaka') at time zone 'Asia/Dhaka')::int as today,
             (select count(*) from predictions where created_at >= ${ws})::int as week_preds,
             (select count(*) from users where is_guest)::int as guests,
             (select count(*) from users where ref_by is not null)::int as referred`),
    db.execute<{ platform: string; n: number }>(sql`select coalesce(platform, '?') as platform, count(*)::int as n from events where type = 'share' group by 1 order by 2 desc`),
    db.execute<{ slug: string; kickoff_at: string; home: string; away: string }>(sql`
      select m.slug, m.kickoff_at, h.name_en as home, a.name_en as away from matches m
        join teams h on h.id = m.home_team_id join teams a on a.id = m.away_team_id
       where m.status <> 'finished' and m.status <> 'postponed' and m.kickoff_at < now() - interval '105 minutes'
       order by m.kickoff_at`),
    db.execute<{ n: number; brand: number }>(sql`select count(*)::int as n, count(*) filter (where kind = 'brand')::int as brand from contact_messages where status = 'new'`),
    // Where people come from: visits (one per browser session), new players and their predictions, by first-touch source.
    db.execute<{ source: string; today: number; week: number; total: number; players: number; preds: number }>(sql`
      with today as (select date_trunc('day', now() at time zone 'Asia/Dhaka') at time zone 'Asia/Dhaka' as t),
      v as (
        select coalesce(platform, 'direct') as source,
               count(*) filter (where created_at >= (select t from today))::int as today,
               count(*) filter (where created_at >= now() - interval '7 days')::int as week,
               count(*)::int as total
          from events where type = 'visit' group by 1),
      u as (select coalesce(ref_src, 'direct') as source, count(*)::int as players from users where role <> 'admin' group by 1),
      p as (select coalesce(u.ref_src, 'direct') as source, count(*)::int as preds from predictions pr join users u on u.id = pr.user_id where u.role <> 'admin' group by 1)
      select coalesce(v.source, u.source, p.source) as source, coalesce(v.today, 0) as today, coalesce(v.week, 0) as week, coalesce(v.total, 0) as total,
             coalesce(u.players, 0) as players, coalesce(p.preds, 0) as preds
        from v full join u on u.source = v.source full join p on p.source = coalesce(v.source, u.source)
       order by total desc, players desc`),
  ]);
  const newMsgs = inbox.rows[0];
  const t = totals.rows[0];
  const card = (label: string, v: number) => (
    <div className="card p-4 text-center"><p className="text-2xl font-bold">{toBn(v)}</p><p className="text-xs text-muted">{label}</p></div>
  );
  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold">ড্যাশবোর্ড</h1>
      {newMsgs?.n > 0 && (
        <Link href="/admin/messages" className="card flex items-center justify-between border-accent/60 p-4">
          <span><b>{toBn(newMsgs.n)}টা নতুন বার্তা</b>{newMsgs.brand > 0 && <span className="text-accent"> ({toBn(newMsgs.brand)}টা ব্র্যান্ড থেকে)</span>}</span>
          <span className="text-sm text-accent">দেখো</span>
        </Link>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {card("মোট ইউজার", t.users)}
        {card("আজকের সাইন আপ", t.today)}
        {card("এই সপ্তাহের প্রেডিকশন", t.week_preds)}
        {card("রেফারেল থেকে", t.referred)}
      </div>
      <section className="card overflow-x-auto p-4">
        <h2 className="mb-1 font-bold">কোথা থেকে আসছে</h2>
        <p className="mb-3 text-xs text-muted">ভিজিট = একজন মানুষের একবার আসা। প্লেয়ার আর প্রেডিকশন গোনা হয় সে প্রথম কোথা থেকে এসেছিল সেই হিসাবে।</p>
        {traffic.rows.length ? (
          <table className="w-full min-w-[420px] text-sm">
            <thead className="text-left text-xs text-muted">
              <tr><th className="pb-2 font-normal">উৎস</th><th className="pb-2 text-right font-normal">আজ</th><th className="pb-2 text-right font-normal">৭ দিন</th><th className="pb-2 text-right font-normal">মোট ভিজিট</th><th className="pb-2 text-right font-normal">প্লেয়ার</th><th className="pb-2 text-right font-normal">প্রেডিকশন</th></tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {traffic.rows.map((r) => (
                <tr key={r.source}>
                  <td className="py-2 font-semibold">{({ facebook: "Facebook", youtube: "YouTube", instagram: "Instagram", whatsapp: "WhatsApp", google: "Google", x: "X (Twitter)", tiktok: "TikTok", direct: "সরাসরি / অজানা" } as Record<string, string>)[r.source] ?? r.source}</td>
                  <td className="py-2 text-right">{toBn(r.today)}</td>
                  <td className="py-2 text-right">{toBn(r.week)}</td>
                  <td className="py-2 text-right font-bold">{toBn(r.total)}</td>
                  <td className="py-2 text-right">{toBn(r.players)}</td>
                  <td className="py-2 text-right">{toBn(r.preds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="text-sm text-muted">এখনো কোনো ভিজিট রেকর্ড হয়নি। নতুন ভিজিট থেকে এখানে দেখাবে।</p>}
        <p className="mt-3 text-xs text-muted">
          নিখুঁত হিসাবের জন্য পোস্টে এই লিংক দাও: <code className="select-all">matchmindfc.vercel.app/?src=facebook</code>, <code className="select-all">?src=youtube</code>, <code className="select-all">?src=instagram</code>
        </p>
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
      <section className="card p-4">
        <h2 className="mb-2 font-bold">শেয়ার (প্ল্যাটফর্ম অনুযায়ী)</h2>
        {shares.rows.length ? (
          <ul className="space-y-1 text-sm">{shares.rows.map((r) => <li key={r.platform} className="flex justify-between"><span>{r.platform}</span><b>{toBn(r.n)}</b></li>)}</ul>
        ) : <p className="text-sm text-muted">এখনো শেয়ার নেই</p>}
      </section>
      <section className="card p-4">
        <h2 className="mb-2 font-bold">ফলাফল বাকি</h2>
        {pending.rows.length ? (
          <ul className="space-y-1 text-sm">{pending.rows.map((r) => <li key={r.slug}>{r.home} vs {r.away}</li>)}</ul>
        ) : <p className="text-sm text-muted">কোনো ফলাফল বাকি নেই</p>}
        <Link href="/admin/results" className="mt-2 block text-sm text-primary">ফলাফল বসাও</Link>
      </section>
      </div>
    </div>
  );
}
