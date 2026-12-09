import Link from "next/link";
import type { MatchView, SponsorView } from "@/lib/queries";
import { bn } from "@/lib/bn";
import { bnKickoff, toBn } from "@/lib/format";
import { TeamBadge } from "./TeamBadge";
import { Countdown } from "./Countdown";
import { PredictPanel, type PanelPrediction } from "./PredictPanel";
import { SponsorSlot } from "./SponsorSlot";

export function toPanelMatch(m: MatchView) {
  return {
    id: m.id,
    slug: m.slug,
    kickoffAt: m.kickoffAt.toISOString(),
    status: m.status,
    homeScore: m.homeScore,
    awayScore: m.awayScore,
    homeName: m.home.nameEn,
    awayName: m.away.nameEn,
  };
}

export function MatchHeader({ m, big = false }: { m: MatchView; big?: boolean }) {
  const size = big ? 64 : 44;
  const finished = m.status === "finished" && m.homeScore !== null;
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
      <div className="flex flex-col items-center gap-1 text-center">
        <TeamBadge team={m.home} size={size} />
        <span className={`font-semibold leading-tight ${big ? "text-lg" : "text-sm"}`}>{m.home.nameEn}</span>
      </div>
      <div className="text-center">
        {finished ? (
          <>
            <p className="text-xs text-muted">{bn.match.final}</p>
            <p className="text-3xl font-bold">{toBn(m.homeScore)}-{toBn(m.awayScore)}</p>
          </>
        ) : m.status === "live" ? (
          <p className="rounded-full bg-danger px-2 py-0.5 text-xs font-bold">{bn.match.live}</p>
        ) : (
          <p className="text-lg font-bold text-muted">VS</p>
        )}
      </div>
      <div className="flex flex-col items-center gap-1 text-center">
        <TeamBadge team={m.away} size={size} />
        <span className={`font-semibold leading-tight ${big ? "text-lg" : "text-sm"}`}>{m.away.nameEn}</span>
      </div>
    </div>
  );
}

export function MatchCard({
  m,
  prediction,
  player,
  sponsor,
}: {
  m: MatchView;
  prediction: PanelPrediction;
  player: { name: string; via: "account" | "guest" } | null;
  sponsor?: SponsorView | null;
}) {
  return (
    <article className="card p-4">
      <Link href={`/match/${m.slug}`} className="mb-3 flex items-center justify-between text-xs text-muted">
        <span>{m.competition.nameBn}</span>
        <span>{bnKickoff(m.kickoffAt)}</span>
      </Link>
      <Link href={`/match/${m.slug}`} className="block">
        <MatchHeader m={m} />
      </Link>
      {m.status === "scheduled" && <Countdown kickoff={m.kickoffAt.toISOString()} className="mt-2 block text-center text-xs text-accent" />}
      <div className="mt-3">
        <PredictPanel match={toPanelMatch(m)} prediction={prediction} player={player} compact />
      </div>
      {sponsor && (
        <div className="mt-3 border-t border-line pt-2">
          <SponsorSlot sponsor={sponsor} variant="match" matchId={m.id} />
        </div>
      )}
    </article>
  );
}

export function MatchCardSkeleton() {
  return <div className="skeleton h-72" />;
}
