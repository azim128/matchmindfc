/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ChevronRight, Trophy } from "lucide-react";
import { bn } from "@/lib/bn";
import { toBn } from "@/lib/format";
import { getCurrentPrize, getLeaderboard, type Period } from "@/lib/queries";
import { getPastCompetitions, getWinners, periodKey, winnersCaption } from "@/lib/winners";
import { ShareButtons } from "@/components/ShareButtons";

export const metadata = { title: "লিডারবোর্ড" };
export const dynamic = "force-dynamic";

type Row = Awaited<ReturnType<typeof getLeaderboard>>[number];

function Podium({ rows }: { rows: Row[] }) {
  // 2nd, 1st, 3rd: the classic podium order
  const order = [rows[1], rows[0], rows[2]];
  const height = ["h-20", "h-28", "h-16"];
  const place = [2, 1, 3];
  const tone = ["bg-chalk/80 text-bg", "bg-accent text-bg", "bg-[#d9925b] text-bg"];
  return (
    <div className="grid grid-cols-3 items-end gap-2 pt-2">
      {order.map((r, i) =>
        r ? (
          <Link key={r.userId} href={`/u/${r.username}`} className="flex flex-col items-center text-center">
            <span className={`mb-2 flex h-12 w-12 items-center justify-center rounded-full font-display text-xl font-extrabold ${tone[i]} ${place[i] === 1 ? "ring-4 ring-accent/30" : ""}`}>
              {r.name.slice(0, 1)}
            </span>
            <span className="w-full truncate text-sm font-semibold">{r.name}</span>
            <span className="mb-2 font-display text-lg font-extrabold text-accent">{toBn(r.points)}</span>
            <span className={`flex w-full items-start justify-center rounded-t-xl border border-b-0 border-line bg-surface pt-2 font-display text-3xl font-extrabold text-muted ${height[i]}`}>
              {toBn(place[i])}
            </span>
          </Link>
        ) : (
          <span key={i} />
        ),
      )}
    </div>
  );
}

type Tab = Period | "winners";
const TABS: [Tab, string][] = [["week", bn.leaderboard.week], ["month", bn.leaderboard.month], ["all", bn.leaderboard.all], ["winners", "আগের বিজয়ী"]];

function Tabs({ active }: { active: Tab }) {
  return (
    <div className="grid grid-cols-4 gap-1 rounded-2xl border border-line bg-surface p-1">
      {TABS.map(([k, label]) => (
        <Link
          key={k}
          href={`/leaderboard?p=${k}`}
          aria-current={active === k ? "page" : undefined}
          className={`rounded-xl px-1 py-2.5 text-center text-sm font-semibold ${active === k ? "bg-accent text-bg" : "text-muted"}`}
        >
          {label}
        </Link>
      ))}
    </div>
  );
}

async function PastWinners() {
  const list = await getPastCompetitions(6);
  const medal = ["🥇", "🥈", "🥉"];
  return (
    <div className="space-y-5">
      <h1 className="font-display text-[30px] font-extrabold leading-none">{bn.leaderboard.title}</h1>
      <Tabs active="winners" />
      {!list.length ? (
        <p className="rounded-2xl border border-dashed border-line px-4 py-10 text-center text-muted">এখনো কোনো প্রতিযোগিতা শেষ হয়নি। প্রথম বিজয়ী এখানে দেখাবে।</p>
      ) : (
        <ul className="space-y-3">
          {list.map((w) => (
            <li key={w.key}>
              <Link href={`/w/${w.key}`} className="block rounded-2xl border border-line bg-surface p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="rounded-full border border-line px-2 py-0.5 text-xs text-muted">{w.kind === "week" ? "সাপ্তাহিক" : "ব্যাচ"}</span>
                    <p className="mt-1.5 truncate font-display text-lg font-bold leading-tight">{w.kind === "week" ? w.rangeBn : w.titleBn}</p>
                  </div>
                  <span className="flex shrink-0 items-center gap-0.5 text-sm text-accent">বিস্তারিত <ChevronRight size={16} /></span>
                </div>
                <div className="mt-3 flex items-center gap-3 rounded-xl bg-[#3b330c]/60 p-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-bg"><Trophy size={20} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{w.rows[0].name}</p>
                    <p className="text-xs text-muted">{w.prize ? `পেয়েছে ${w.prize}` : "বিজয়ী"}</p>
                  </div>
                  <span className="font-display text-xl font-extrabold text-accent">{toBn(w.rows[0].points)}</span>
                </div>
                {w.rows.length > 1 && (
                  <p className="mt-2 truncate text-sm text-muted">
                    {w.rows.slice(1, 3).map((r, i) => `${medal[i + 1]} ${r.name} ${toBn(r.points)}`).join("   ")}
                  </p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default async function Leaderboard({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const sp = (await searchParams).p;
  if (sp === "winners") return <PastWinners />;
  const period: Period = sp === "month" ? "month" : sp === "all" ? "all" : "week";
  const [rows, prize, top] = await Promise.all([
    getLeaderboard(period),
    getCurrentPrize(period === "month" ? "month" : "week"),
    getWinners(periodKey(period), 3),
  ]);
  return (
    <div className="space-y-5">
      <h1 className="font-display text-[30px] font-extrabold leading-none">{bn.leaderboard.title}</h1>

      {prize && period !== "all" && (
        <section className="flex gap-4 rounded-2xl border border-accent/40 bg-gradient-to-br from-[#3b330c] to-surface p-4">
          {prize.prize.imageUrl ? (
            <img src={prize.prize.imageUrl} alt="" width={72} height={72} className="h-18 w-18 shrink-0 rounded-xl object-cover" />
          ) : (
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-accent text-bg"><Trophy size={30} /></span>
          )}
          <div>
            <p className="text-sm text-accent">{period === "week" ? "এই সপ্তাহের পুরস্কার" : "এই মাসের পুরস্কার"}</p>
            <p className="font-display text-xl font-bold leading-tight">{prize.prize.titleBn}</p>
            {prize.prize.descriptionBn && <p className="mt-1 text-sm text-muted">{prize.prize.descriptionBn}</p>}
            {prize.sponsor && (
              <Link href={`/go/${prize.sponsor.id}`} prefetch={false} className="mt-1 inline-block text-sm font-semibold text-chalk underline decoration-line underline-offset-4">
                স্পনসর: {prize.sponsor.name}
              </Link>
            )}
          </div>
        </section>
      )}

      <Tabs active={period} />

      {!rows.length ? (
        <div className="rounded-2xl border border-dashed border-line px-4 py-10 text-center">
          <p className="text-muted">{bn.leaderboard.empty}</p>
          <Link href="/" className="btn btn-primary mt-4">{bn.predict.cta}</Link>
        </div>
      ) : (
        <>
          <Podium rows={rows} />
          {top && top.rows.length > 0 && (
            <section className="space-y-3 rounded-2xl border border-line bg-surface p-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold">লিডারবোর্ড শেয়ার করো</h2>
                <Link href={`/w/${top.key}`} className="text-sm text-accent">ছবি দেখো</Link>
              </div>
              <ShareButtons cardBase={`/w/${top.key}/card`} url={top.url} text={winnersCaption(top, { link: false })} />
            </section>
          )}
          {rows.length > 3 && (
            <ol className="overflow-hidden rounded-2xl border border-line bg-surface">
              {rows.slice(3).map((r, i) => (
                <li key={r.userId} className="border-b border-line/60 last:border-0">
                  <Link href={`/u/${r.username}`} className="flex items-center gap-3 px-4 py-3">
                    <span className="w-7 text-center font-display text-lg font-bold text-muted">{toBn(i + 4)}</span>
                    <span className="flex-1 truncate">
                      <span className="font-semibold">{r.name}</span>
                      <span className="block text-xs text-muted">{toBn(r.exact)}টা হুবহু, {toBn(r.played)} ম্যাচ</span>
                    </span>
                    <span className="font-display text-xl font-extrabold text-accent">{toBn(r.points)}</span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
      <p className="text-center text-xs text-muted">সপ্তাহ শুরু হয় শুক্রবার সকাল ৬টায় (বাংলাদেশ সময়)। টাই হলে বেশি হুবহু স্কোর যার, সে এগিয়ে।</p>
    </div>
  );
}
