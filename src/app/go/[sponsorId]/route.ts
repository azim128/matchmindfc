import { eq } from "drizzle-orm";
import { db } from "@/db";
import { events, sponsors } from "@/db/schema";

// Counts a sponsor click, then redirects to the sponsor's site.
export async function GET(req: Request, { params }: { params: Promise<{ sponsorId: string }> }) {
  const { sponsorId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(sponsorId)) return new Response("Not found", { status: 404 });
  const s = await db.query.sponsors.findFirst({ where: eq(sponsors.id, sponsorId) });
  if (!s?.linkUrl) return Response.redirect(new URL("/", req.url), 302);
  const m = new URL(req.url).searchParams.get("m");
  await db.insert(events).values({ type: "sponsor_click", sponsorId, matchId: m && /^[0-9a-f-]{36}$/i.test(m) ? m : null });
  return Response.redirect(s.linkUrl, 302);
}
