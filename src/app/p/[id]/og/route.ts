import { renderCard } from "@/lib/card";
import { cardDataFor } from "@/lib/card-data";

// Link-preview image (1200x630) for Facebook, WhatsApp, Messenger, X, Telegram.
// The page links it with ?v=<result version>, so crawlers fetch a fresh card once a result is in.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const data = await cardDataFor((await params).id);
  if (!data) return new Response("Not found", { status: 404 });
  return renderCard(data, "og", { headers: { "cache-control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" } });
}
