import "server-only";
import { getMatchSponsor, getSharedPrediction, getSponsorForSlot, getUserById, getUserPredictionsForMatches } from "@/lib/queries";
import { getRoundBySlug } from "@/lib/rounds";
import { safeName, type CardData, type RoundCardData } from "@/lib/card";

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
    sponsor: sponsor && /^[\x20-\x7E]+$/.test(sponsor.name.replace(/\s*\(.*\)\s*$/, "")) ? { name: sponsor.name.replace(/\s*\(.*\)\s*$/, ""), logoUrl: sponsor.logoUrl } : null,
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

/** Share images can't shape Bangla, so only pass names that are plain Latin text. */
function latinOr(name: string | null | undefined, fallback: string | null = null) {
  return name && /^[\x20-\x7E]+$/.test(name) ? name : fallback;
}

export async function roundCardDataFor(slug: string, userId: string): Promise<RoundCardData | null> {
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return null;
  const round = await getRoundBySlug(slug);
  if (!round) return null;
  const [user, preds] = await Promise.all([
    getUserById(userId),
    getUserPredictionsForMatches(userId, round.matches.map((m) => m.id)),
  ]);
  if (!user) return null;
  const rows = round.matches
    .filter((m) => preds.has(m.id))
    .map((m) => {
      const p = preds.get(m.id)!;
      const finished = m.status === "finished" && m.homeScore !== null;
      return { home: m.home, away: m.away, homeScore: p.homeScore, awayScore: p.awayScore, points: finished ? p.points ?? 0 : null };
    });
  if (!rows.length) return null;
  const anyFinished = rows.some((r) => r.points !== null);
  const sponsor = round.sponsorId ? await getMatchSponsor(round.matches[0]?.id ?? "", round.sponsorId).catch(() => null) : null;
  const sponsorName = latinOr(sponsor?.name?.replace(/\s*\(.*\)\s*$/, ""));
  return {
    title: latinOr(round.titleEn, latinOr(round.competition?.nameEn, "MatchMind Predictor"))!,
    playerName: safeName(user.name, user.username),
    rows,
    totalPoints: anyFinished ? rows.reduce((s, r) => s + (r.points ?? 0), 0) : null,
    sponsor: sponsorName ? { name: sponsorName, logoUrl: sponsor?.logoUrl ?? null } : null,
  };
}
