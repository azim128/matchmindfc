import { renderWinnersCard, type CardFormat } from "@/lib/card";
import { asJpeg } from "@/lib/jpeg";
import { getWinners } from "@/lib/winners";

export const dynamic = "force-dynamic";

/** Winners image. ?format=og (link preview, JPEG) | square | story; ?dl=1 downloads it. */
export async function GET(req: Request, { params }: { params: Promise<{ key: string }> }) {
  const w = await getWinners((await params).key, 3);
  if (!w) return new Response("Not found", { status: 404 });
  const q = new URL(req.url).searchParams;
  const format = (["og", "square", "story"].includes(q.get("format") ?? "") ? q.get("format") : "og") as CardFormat;
  const res = await renderWinnersCard(
    {
      title: (w.kind === "week" && !w.complete ? "This Week's Top 3" : w.titleEn).toUpperCase(),
      range: w.rangeEn,
      complete: w.complete || w.kind === "all",
      rows: w.rows,
    },
    format,
  );
  const headers: Record<string, string> = { "cache-control": "public, max-age=300, s-maxage=300, stale-while-revalidate=3600" };
  if (q.get("dl")) headers["content-disposition"] = `attachment; filename="matchmind-winners-${w.key}-${format}.jpg"`;
  return asJpeg(res, headers);
}
