import { renderMatchCard } from "@/lib/card";
import { getMatchBySlug } from "@/lib/queries";

export const alt = "MatchMind: কে জিতবে?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const m = await getMatchBySlug((await params).slug);
  if (!m) return new Response("Not found", { status: 404 });
  return renderMatchCard({ home: m.home, away: m.away, competition: m.competition.nameEn, kickoffAt: m.kickoffAt });
}
