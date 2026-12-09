import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { bn } from "@/lib/bn";
import { bnKickoff } from "@/lib/format";
import { getMatchBySlug, getMatchSplit, getMatchSponsor, getUserPrediction } from "@/lib/queries";
import { realtimeUrl, sealSplit } from "@/lib/realtime";
import { getCurrentUser } from "@/lib/session";
import { MatchCard } from "@/components/MatchCard";
import { LiveSplit } from "@/components/LiveSplit";
import { LiteVideo } from "@/components/LiteVideo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const m = await getMatchBySlug((await params).slug);
  if (!m) return {};
  const title = `${m.home.nameEn} vs ${m.away.nameEn}: কে জিতবে?`;
  return { title, description: `${m.competition.nameBn}, ${bnKickoff(m.kickoffAt)}। তোমার প্রেডিকশন দাও MatchMind-এ।`, alternates: { canonical: `/match/${m.slug}` }, openGraph: { title, url: `/match/${m.slug}` } };
}

export default async function MatchPage({ params }: Props) {
  const m = await getMatchBySlug((await params).slug);
  if (!m) notFound();
  const user = await getCurrentUser();
  const [pred, split, sealed, sponsor] = await Promise.all([
    user ? getUserPrediction(user.id, m.id) : null,
    getMatchSplit(m.id),
    sealSplit(m.id),
    getMatchSponsor(m.id, m.sponsorId).catch(() => null),
  ]);
  const initial = { match_id: m.id, total: split.total, home_win: split.homeWin, draw: split.draw, away_win: split.awayWin };

  return (
    <div className="space-y-5">
      <Link href="/" className="-mt-1 inline-flex items-center gap-1 text-sm text-muted hover:text-chalk">
        <ChevronLeft size={16} /> সব ম্যাচ
      </Link>
      <MatchCard
        m={m}
        featured
        sponsor={sponsor}
        player={user ? { name: user.name, via: user.via } : null}
        prediction={pred ? { id: pred.id, homeScore: pred.homeScore, awayScore: pred.awayScore, points: pred.points } : null}
      />

      {m.previewBn && (
        <section className="border-l-4 border-accent pl-4">
          <h2 className="mb-1 font-display text-lg font-bold">ম্যাচ প্রিভিউ</h2>
          <p className="leading-relaxed text-chalk/90">{m.previewBn}</p>
        </section>
      )}

      <LiveSplit sealed={sealed} url={realtimeUrl()} initial={initial} matchId={m.id} homeName={m.home.nameEn} awayName={m.away.nameEn} />

      {m.videoUrl && (
        <section className="card p-4">
          <h2 className="mb-3 font-display text-lg font-bold">{bn.share.watchPreview}</h2>
          <LiteVideo url={m.videoUrl} title={`${m.home.nameEn} vs ${m.away.nameEn}`} matchId={m.id} />
        </section>
      )}
    </div>
  );
}
