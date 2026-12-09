import { z } from "zod";
import { sealSplit } from "@/lib/realtime";

// Renews the sealed live query for a match's prediction split. Aggregate-only, so it's public.
export async function POST(req: Request) {
  const body = z.object({ matchId: z.string().uuid() }).safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "bad request" }, { status: 400 });
  const sealed = await sealSplit(body.data.matchId);
  if (!sealed) return Response.json({ error: "realtime unavailable" }, { status: 503 });
  return Response.json(sealed, { headers: { "cache-control": "no-store" } });
}
