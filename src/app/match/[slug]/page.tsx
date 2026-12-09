import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { bn } from "@/lib/bn";
import { bnKickoff } from "@/lib/format";
import { getMatchBySlug, getMatchSplit, getMatchSponsor, getUserPrediction } from "@/lib/queries";
import { realtimeUrl, sealSplit } from "@/lib/realtime";
import { getCurrentUser } from "@/lib/session";
import { MatchHeader, toPanelMatch } from "@/components/MatchCard";
import { Countdown } from "@/components/Countdown";
import { PredictPanel } from "@/components/PredictPanel";
import { LiveSplit } from "@/components/LiveSplit";
import { SponsorSlot } from "@/components/SponsorSlot";
import { LiteVideo } from "@/components/LiteVideo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const m = await getMatchBySlug((await params).slug);
  if (!m) return {};
  const title = `${m.home.nameEn} vs ${m.away.nameEn}: কে জিতবে?`;
  return { title, description: `${m.competition.nameBn} · ${bnKickoff(m.kickoffAt)}। তোমার প্রেডিকশন দাও MatchMind-এ।`, openGraph: { title } };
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
    <div className="space-y-4">
      <section className="card p-5">
        <p className="mb-4 flex justify-between text-sm text-muted">
          <span>{m.competition.nameBn}</span>
          <span>{bnKickoff(m.kickoffAt)}</span>
        </p>
        <MatchHeader m={m} big />
        {m.status === "scheduled" && <Countdown kickoff={m.kickoffAt.toISOString()} className="mt-3 block text-center text-sm text-accent" />}
        <div className="mt-5">
          <PredictPanel
            match={toPanelMatch(m)}
            player={user ? { name: user.name, via: user.via } : null}
            prediction={pred ? { id: pred.id, homeScore: pred.homeScore, awayScore: pred.awayScore, points: pred.points } : null}
          />
        </div>
        {sponsor && (
          <div className="mt-4 border-t border-line pt-3">
            <SponsorSlot sponsor={sponsor} variant="match" matchId={m.id} />
          </div>
        )}
      </section>

      {m.previewBn && <p className="card p-4 leading-relaxed">{m.previewBn}</p>}

      <LiveSplit sealed={sealed} url={realtimeUrl()} initial={initial} matchId={m.id} homeName={m.home.nameEn} awayName={m.away.nameEn} />

      {m.videoUrl && (
        <section className="card p-4">
          <h2 className="mb-2 font-bold">{bn.share.watchPreview}</h2>
          <LiteVideo url={m.videoUrl} title={`${m.home.nameEn} vs ${m.away.nameEn}`} matchId={m.id} />
        </section>
      )}
    </div>
  );
}
