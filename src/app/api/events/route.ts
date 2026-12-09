import { z } from "zod";
import { db } from "@/db";
import { events } from "@/db/schema";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { guestUserIdFromCookie } from "@/lib/session";

const schema = z.object({
  type: z.enum(["share", "sponsor_impression", "sponsor_click", "video_click", "visit"]),
  matchId: z.string().uuid().optional(),
  sponsorId: z.string().uuid().optional(),
  platform: z.string().max(20).optional(),
});

// Beacon endpoint for shares, sponsor impressions and video clicks. 120 events/min per IP.
export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  if (!(await rateLimit(`events:${await clientIp()}`, 120, 60))) return new Response(null, { status: 429 });
  const userId = await guestUserIdFromCookie().catch(() => null);
  await db.insert(events).values({ ...parsed.data, userId });
  return new Response(null, { status: 204 });
}
