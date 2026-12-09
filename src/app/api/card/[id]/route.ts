import { renderCard, type CardFormat } from "@/lib/card";
import { cardDataFor, SAMPLE_CARD } from "@/lib/card-data";

// Downloadable share cards: ?format=story (1080x1920) or ?format=square (1080x1080). ?dl=1 forces download.
// /api/card/sample renders demo data (used to check Bangla rendering).
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  const f = url.searchParams.get("format");
  const format: CardFormat = f === "square" ? "square" : f === "og" ? "og" : "story";
  const data = id === "sample" ? { ...SAMPLE_CARD, points: url.searchParams.has("points") ? Number(url.searchParams.get("points")) : null } : await cardDataFor(id);
  if (!data) return new Response("Not found", { status: 404 });
  const headers: Record<string, string> = { "cache-control": "public, max-age=300, s-maxage=600, stale-while-revalidate=86400" };
  if (url.searchParams.get("dl")) headers["content-disposition"] = `attachment; filename="matchmind-${format}.png"`;
  return renderCard(data, format, { headers });
}
