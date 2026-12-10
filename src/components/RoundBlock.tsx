import type { RoundView } from "@/lib/rounds";
import { getRoundPlayerCount } from "@/lib/rounds";
import { getUserPredictionsForMatches } from "@/lib/queries";
import type { CurrentUser } from "@/lib/session";
import { RoundCard } from "./RoundCard";

/** Server wrapper: loads the viewer's predictions and the player count, then renders the batch ticket. */
export async function RoundBlock({ round, user, featured = false, linkTitle = true }: { round: RoundView; user: CurrentUser | null; featured?: boolean; linkTitle?: boolean }) {
  const [preds, playerCount] = await Promise.all([
    user ? getUserPredictionsForMatches(user.id, round.matches.map((m) => m.id)) : Promise.resolve(new Map()),
    getRoundPlayerCount(round.id).catch(() => 0),
  ]);
  return (
    <RoundCard
      featured={featured}
      linkTitle={linkTitle}
      round={{ id: round.id, slug: round.slug, titleBn: round.titleBn, subtitleBn: round.subtitleBn, competitionBn: round.competition?.nameBn ?? null, prize: round.prize }}
      player={user ? { id: user.id, name: user.name } : null}
      playerCount={playerCount}
      matches={round.matches.map((m) => {
        const p = preds.get(m.id);
        return {
          id: m.id,
          slug: m.slug,
          kickoffAt: m.kickoffAt.toISOString(),
          status: m.status,
          homeScore: m.homeScore,
          awayScore: m.awayScore,
          home: m.home,
          away: m.away,
          prediction: p ? { homeScore: p.homeScore, awayScore: p.awayScore, points: p.points } : null,
        };
      })}
    />
  );
}
