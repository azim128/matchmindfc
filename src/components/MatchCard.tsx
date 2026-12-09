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

/** Teams facing each other with the score, "live" or a plain versus mark between them. */
export function MatchHeader({ m, big = false }: { m: MatchView; big?: boolean }) {
  const size = big ? 64 : 40;
  const finished = m.status === "finished" && m.homeScore !== null;
  const name = `font-display font-bold leading-tight ${big ? "text-xl" : "text-[17px]"}`;
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
      <div className="flex flex-col items-center gap-1.5 text-center">
        <TeamBadge team={m.home} size={size} />
        <span className={name}>{m.home.nameEn}</span>
      </div>
      <div className="min-w-16 text-center">
        {finished ? (
          <span className="scoreboard inline-block px-3 py-1 text-3xl leading-none">
            {toBn(m.homeScore)}-{toBn(m.awayScore)}
          </span>
        ) : m.status === "live" ? (
          <span className="inline-flex flex-col items-center gap-1">
            {m.homeScore !== null && (
              <span className="scoreboard inline-block px-3 py-1 text-3xl leading-none">
                {toBn(m.homeScore)}-{toBn(m.awayScore ?? 0)}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-2.5 py-1 text-xs font-bold text-white">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> {bn.match.live}
            </span>
          </span>
        ) : (
          <span className="font-display text-2xl font-extrabold text-muted/70">বনাম</span>
        )}
      </div>
      <div className="flex flex-col items-center gap-1.5 text-center">
        <TeamBadge team={m.away} size={size} />
        <span className={name}>{m.away.nameEn}</span>
      </div>
    </div>
  );
}

/**
 * A match as a ticket: match details on top, a perforated tear line, and the stub
 * where the fan sets their score (or sees the score they locked in).
 */
export function MatchCard({
  m,
  prediction,
  player,
  sponsor,
  featured = false,
}: {
  m: MatchView;
  prediction: PanelPrediction;
  player: { name: string; via: "account" | "guest" } | null;
  sponsor?: SponsorView | null;
  featured?: boolean;
}) {
  return (
    <article className={`ticket overflow-visible ${featured ? "shadow-[0_24px_60px_-20px_rgba(0,0,0,.6)]" : ""}`}>
      <Link href={`/match/${m.slug}`} className={`block rounded-t-[17px] px-4 pt-3.5 ${featured ? "pitch-lines pb-4" : "pb-3"}`}>
        <div className="mb-3 flex items-center justify-between gap-2 text-[13px]">
          <span className="rounded-full border border-line bg-bg/40 px-2.5 py-0.5 font-semibold text-chalk">{m.competition.nameBn}</span>
          <span className="text-muted">{bnKickoff(m.kickoffAt)}</span>
        </div>
        <MatchHeader m={m} big={featured} />
        {m.status === "scheduled" && (
          <Countdown kickoff={m.kickoffAt.toISOString()} big className={featured ? "mt-3" : "mt-2"} />
        )}
      </Link>
      <div className="ticket-tear" aria-hidden="true" />
      <div className={`ticket-stub px-4 pb-4 ${featured ? "pt-4" : "pt-3.5"}`}>
        <PredictPanel match={toPanelMatch(m)} prediction={prediction} player={player} compact={!featured} />
        {sponsor && (
          <div className="mt-3 border-t border-line/60 pt-2.5">
            <SponsorSlot sponsor={sponsor} variant="match" matchId={m.id} />
          </div>
        )}
      </div>
    </article>
  );
}

export function MatchCardSkeleton() {
  return <div className="skeleton h-80" />;
}
