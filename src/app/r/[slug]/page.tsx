import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { toBn } from "@/lib/format";
import { getRoundBySlug, getRoundLeaderboard } from "@/lib/rounds";
import { getMatchSponsor } from "@/lib/queries";
import { getCurrentUser } from "@/lib/session";
import { RoundBlock } from "@/components/RoundBlock";
import { SponsorSlot } from "@/components/SponsorSlot";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await getRoundBySlug((await params).slug);
  if (!r) return {};
  const title = `${r.titleBn}: সব ম্যাচের স্কোর প্রেডিক্ট করো`;
  return { title, description: `${toBn(r.matches.length)}টা ম্যাচ, এক টিকিটে। MatchMind-এ ফ্রি প্রেডিক্ট করো।`, alternates: { canonical: `/r/${r.slug}` }, openGraph: { title, url: `/r/${r.slug}` } };
}

export default async function RoundPage({ params }: Props) {
  const round = await getRoundBySlug((await params).slug);
  if (!round) notFound();
  const [user, board, sponsor] = await Promise.all([
    getCurrentUser(),
    getRoundLeaderboard(round.id),
    round.sponsorId && round.matches[0] ? getMatchSponsor(round.matches[0].id, round.sponsorId).catch(() => null) : Promise.resolve(null),
  ]);
  return (
    <div className="space-y-6">
      <Link href="/" className="-mt-1 inline-flex items-center gap-1 text-sm text-muted hover:text-chalk">
        <ChevronLeft size={16} /> সব ব্যাচ
      </Link>
      <RoundBlock round={round} user={user} featured linkTitle={false} />
      {sponsor && <SponsorSlot sponsor={sponsor} variant="post_predict" />}

      <section>
        <h2 className="mb-3 font-display text-[22px] font-bold">এই ব্যাচের সেরা</h2>
        {board.length ? (
          <ol className="overflow-hidden rounded-2xl border border-line bg-surface">
            {board.map((r, i) => (
              <li key={r.userId} className="border-b border-line/60 last:border-0">
                <Link href={`/u/${r.username}`} className="flex items-center gap-3 px-4 py-3">
                  <span className={`w-7 text-center font-display text-lg font-bold ${i < 3 ? "text-accent" : "text-muted"}`}>{toBn(i + 1)}</span>
                  <span className="flex-1 truncate">
                    <span className="font-semibold">{r.name}</span>
                    <span className="block text-xs text-muted">{toBn(r.exact)}টা হুবহু, {toBn(r.played)} ম্যাচ</span>
                  </span>
                  <span className="font-display text-xl font-extrabold text-accent">{toBn(r.points)}</span>
                </Link>
              </li>
            ))}
          </ol>
        ) : (
          <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
            প্রথম ম্যাচের ফলাফল এলে এখানে পয়েন্ট টেবিল দেখাবে
          </p>
        )}
      </section>
    </div>
  );
}
