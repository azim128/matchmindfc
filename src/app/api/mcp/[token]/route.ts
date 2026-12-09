import { timingSafeEqual } from "node:crypto";
import { createMcpHandler } from "mcp-handler";
import { runAsMcpAdmin } from "@/lib/admin-context";
import { registerTools } from "@/lib/mcp/tools";

// Admin MCP server for MatchMind Predictor: https://<site>/api/mcp/<MCP_TOKEN>
// The token in the URL is the password (Claude's custom connectors take a URL only), so keep the
// link private; change MCP_TOKEN in Vercel to revoke it. Every tool acts with full admin rights.

export const maxDuration = 60;

const handler = createMcpHandler(registerTools, {
  serverInfo: { name: "matchmind-predictor", version: "1.0.0" },
  instructions:
    "Admin tools for MatchMind Predictor, a Bangla football score-prediction app (Bangladesh). " +
    "Times are Bangladesh time (UTC+6). Start with get_overview. Teams and leagues can be named in English; " +
    "use list_teams / list_leagues when unsure. Show fans Bangla text where the tool expects *_bn fields.",
});

function allowed(token: string) {
  const want = process.env.MCP_TOKEN ?? "";
  if (want.length < 24) return false;
  const a = Buffer.from(token), b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function handle(req: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!allowed((await params).token)) return new Response("Not found", { status: 404 });
  return runAsMcpAdmin(() => handler(req));
}

export { handle as GET, handle as POST, handle as DELETE };
