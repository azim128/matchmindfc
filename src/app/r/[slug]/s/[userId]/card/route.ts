import { renderRoundCard, type CardFormat } from "@/lib/card";
import { roundCardDataFor } from "@/lib/card-data";
import { asJpeg } from "@/lib/jpeg";

// Share image for one player's whole batch: ?format=og (1200x630, default), story or square. ?dl=1 downloads.
export async function GET(req: Request, { params }: { params: Promise<{ slug: string; userId: string }> }) {
  const { slug, userId } = await params;
  const url = new URL(req.url);
  const f = url.searchParams.get("format");
  const format: CardFormat = f === "story" ? "story" : f === "square" ? "square" : "og";
  const data = await roundCardDataFor(slug, userId);
  if (!data) return new Response("Not found", { status: 404 });
  const headers: Record<string, string> = { "cache-control": "public, max-age=300, s-maxage=600, stale-while-revalidate=86400" };
  if (url.searchParams.get("dl")) headers["content-disposition"] = `attachment; filename="matchmind-${slug}-${format}.png"`;
  // The link-preview size goes out as a small JPEG; downloads stay PNG.
  if (format === "og" && !url.searchParams.get("dl")) return asJpeg(await renderRoundCard(data, format));
  return renderRoundCard(data, format, { headers });
}
