import { renderRoundCard } from "@/lib/card";
import { getRoundBySlug } from "@/lib/rounds";
import { asJpeg } from "@/lib/jpeg";

export const size = { width: 1200, height: 630 };
export const contentType = "image/jpeg";
export const alt = "MatchMind batch";

/** Link preview for a batch page: the batch's matches with "VS", inviting people to predict. */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const round = await getRoundBySlug((await params).slug);
  const latin = (v?: string | null) => (v && /^[\x20-\x7E]+$/.test(v) ? v : null);
  return asJpeg(await renderRoundCard(
    {
      title: latin(round?.titleEn) ?? latin(round?.competition?.nameEn) ?? "MatchMind Predictor",
      playerName: "",
      rows: (round?.matches ?? []).map((m) => ({ home: m.home, away: m.away, homeScore: null, awayScore: null, points: null })),
      totalPoints: null,
    },
    "og",
  ));
}
