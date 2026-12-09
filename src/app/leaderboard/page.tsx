/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { bn } from "@/lib/bn";
import { toBn } from "@/lib/format";
import { getCurrentPrize, getLeaderboard, type Period } from "@/lib/queries";

export const metadata = { title: "লিডারবোর্ড" };
export const dynamic = "force-dynamic";

export default async function Leaderboard({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const sp = (await searchParams).p;
  const period: Period = sp === "month" ? "month" : sp === "all" ? "all" : "week";
  const [rows, prize] = await Promise.all([getLeaderboard(period), getCurrentPrize(period === "month" ? "month" : "week")]);
  const tabs: [Period, string][] = [["week", bn.leaderboard.week], ["month", bn.leaderboard.month], ["all", bn.leaderboard.all]];
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">{bn.leaderboard.title}</h1>
      {prize && period !== "all" && (
        <section className="card flex gap-3 p-4">
          {prize.prize.imageUrl && <img src={prize.prize.imageUrl} alt="" width={72} height={72} className="h-18 w-18 rounded-xl object-cover" />}
          <div>
            <p className="text-xs text-accent">🏆 {period === "week" ? "এই সপ্তাহের পুরস্কার" : "এই মাসের পুরস্কার"}</p>
            <p className="font-bold">{prize.prize.titleBn}</p>
            {prize.prize.descriptionBn && <p className="text-sm text-muted">{prize.prize.descriptionBn}</p>}
            {prize.sponsor && (
              <Link href={`/go/${prize.sponsor.id}`} prefetch={false} className="text-xs text-primary">স্পনসর: {prize.sponsor.name}</Link>
            )}
          </div>
        </section>
      )}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface p-1">
        {tabs.map(([k, label]) => (
          <Link key={k} href={`/leaderboard?p=${k}`} className={`rounded-lg py-2 text-center text-sm ${period === k ? "bg-primary font-bold text-bg" : "text-muted"}`}>
            {label}
          </Link>
        ))}
      </div>
      {!rows.length ? (
        <p className="card p-6 text-center text-muted">{bn.leaderboard.empty}</p>
      ) : (
        <ol className="card divide-y divide-line">
          {rows.map((r, i) => (
            <li key={r.userId}>
              <Link href={`/u/${r.username}`} className="flex items-center gap-3 px-4 py-3">
                <span className={`w-8 text-center text-lg font-bold ${i < 3 ? "text-accent" : "text-muted"}`}>{i < 3 ? ["🥇", "🥈", "🥉"][i] : toBn(i + 1)}</span>
                <span className="flex-1 truncate">
                  <span className="font-semibold">{r.name}</span>
                  <span className="block text-xs text-muted">{toBn(r.exact)}টা হুবহু · {toBn(r.played)} ম্যাচ</span>
                </span>
                <span className="text-lg font-bold text-accent">{toBn(r.points)}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
      <p className="text-center text-xs text-muted">সপ্তাহ শুরু হয় শুক্রবার সকাল ৬টায় (বাংলাদেশ সময়)</p>
    </div>
  );
}
