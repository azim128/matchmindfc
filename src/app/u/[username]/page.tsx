import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, eq, lte } from "drizzle-orm";
import { db } from "@/db";
import { matches, predictions } from "@/db/schema";
import { toBn } from "@/lib/format";
import { getMatchById, getUserByUsername, getUserRank } from "@/lib/queries";
import { PredictionList } from "@/components/PredictionList";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const u = await getUserByUsername((await params).username);
  return u ? { title: `${u.name} (@${u.username})` } : {};
}

export default async function Profile({ params }: Props) {
  const u = await getUserByUsername((await params).username);
  if (!u || u.isBanned) notFound();
  const rank = await getUserRank(u.id);
  // Public profile shows only predictions for matches that already kicked off.
  const rows = await db
    .select({ p: predictions })
    .from(predictions)
    .innerJoin(matches, eq(matches.id, predictions.matchId))
    .where(and(eq(predictions.userId, u.id), lte(matches.kickoffAt, new Date())))
    .orderBy(matches.kickoffAt)
    .limit(20);
  const items = (await Promise.all(rows.reverse().map(async (r) => ({ ...r.p, match: (await getMatchById(r.p.matchId))! })))).filter((x) => x.match);
  const correct = items.filter((i) => (i.points ?? 0) > 0).length;
  const scored = items.filter((i) => i.points !== null).length;
  return (
    <div className="space-y-4">
      <section className="ticket pitch-lines px-5 pb-5 pt-6 text-center">
        <div className="mx-auto mb-3 flex h-20 w-20 items-center justify-center rounded-full bg-accent font-display text-4xl font-extrabold text-bg ring-4 ring-accent/25">{u.name.slice(0, 1)}</div>
        <h1 className="font-display text-[28px] font-extrabold leading-none">{u.name}</h1>
        <p className="text-sm text-muted">@{u.username}</p>
        <div className="mt-5 grid grid-cols-3 divide-x divide-line rounded-2xl border border-line bg-bg/50 py-3">
          <div><p className="text-xs text-muted">র‍্যাংক</p><p className="font-display text-2xl font-extrabold">{rank ? toBn(rank.rank) : "–"}</p></div>
          <div><p className="text-xs text-muted">পয়েন্ট</p><p className="font-display text-2xl font-extrabold text-accent">{toBn(rank?.points ?? 0)}</p></div>
          <div><p className="text-xs text-muted">সঠিকের হার</p><p className="font-display text-2xl font-extrabold">{scored ? `${toBn(Math.round((correct / scored) * 100))}%` : "–"}</p></div>
        </div>
      </section>
      <h2 className="font-display text-[22px] font-bold">সাম্প্রতিক প্রেডিকশন</h2>
      {items.length ? <PredictionList items={items} /> : <p className="card p-4 text-center text-muted">এখনো কোনো শেষ হওয়া ম্যাচ নেই</p>}
    </div>
  );
}
