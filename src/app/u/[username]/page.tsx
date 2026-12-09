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
      <section className="card p-5 text-center">
        <div className="mx-auto mb-2 flex h-16 w-16 items-center justify-center rounded-full bg-surface-2 text-2xl font-bold">{u.name.slice(0, 1)}</div>
        <h1 className="text-xl font-bold">{u.name}</h1>
        <p className="text-sm text-muted">@{u.username}</p>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <div><p className="text-xs text-muted">র‍্যাংক</p><p className="text-xl font-bold">{rank ? `#${toBn(rank.rank)}` : "–"}</p></div>
          <div><p className="text-xs text-muted">পয়েন্ট</p><p className="text-xl font-bold text-accent">{toBn(rank?.points ?? 0)}</p></div>
          <div><p className="text-xs text-muted">সঠিকের হার</p><p className="text-xl font-bold">{scored ? `${toBn(Math.round((correct / scored) * 100))}%` : "–"}</p></div>
        </div>
      </section>
      <h2 className="font-bold">সাম্প্রতিক প্রেডিকশন</h2>
      {items.length ? <PredictionList items={items} /> : <p className="card p-4 text-center text-muted">এখনো কোনো শেষ হওয়া ম্যাচ নেই</p>}
    </div>
  );
}
