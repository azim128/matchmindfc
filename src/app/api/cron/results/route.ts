import { timingSafeEqual } from "node:crypto";
import { syncResults } from "@/lib/auto-results";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** With CRON_SECRET set, callers must send it; without it the endpoint is open but throttled to one API call per 2 minutes. */
function authorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

/** Called every 10 minutes by the GitHub Actions schedule (and Vercel cron, if configured). */
async function handle(req: Request) {
  if (!authorized(req)) return new Response("Not found", { status: 404 });
  const report = await syncResults();
  return Response.json(report, { headers: { "cache-control": "no-store" } });
}

export const GET = handle;
export const POST = handle;
