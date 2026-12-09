import "server-only";
import { getSharedPrediction, getSponsorForSlot } from "@/lib/queries";
import { safeName, type CardData } from "@/lib/card";

export async function cardDataFor(predictionId: string): Promise<CardData | null> {
  const p = await getSharedPrediction(predictionId);
  if (!p) return null;
  const sponsor = await getSponsorForSlot("share_card", p.match.id).catch(() => null);
  const finished = p.match.status === "finished" && p.match.homeScore !== null;
  return {
    home: p.match.home,
    away: p.match.away,
    homeScore: p.homeScore,
    awayScore: p.awayScore,
    playerName: safeName(p.user.name, p.user.username),
    competition: p.match.competition.nameEn,
    kickoffAt: p.match.kickoffAt,
    points: finished ? p.points ?? 0 : null,
    sponsor: sponsor ? { name: sponsor.name, logoUrl: sponsor.logoUrl } : null,
  };
}

export const SAMPLE_CARD: CardData = {
  home: { nameEn: "Barcelona", shortName: "BAR", color: "#A50044", logoUrl: null },
  away: { nameEn: "Real Madrid", shortName: "RMA", color: "#FEBE10", logoUrl: null },
  homeScore: 2,
  awayScore: 1,
  playerName: "Azim",
  competition: "La Liga",
  kickoffAt: new Date("2026-12-14T19:00:00Z"),
  points: null,
  sponsor: null,
};
