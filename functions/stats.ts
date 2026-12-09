import { Hono } from "hono";
import { cors } from "hono/cors";
import { Pool } from "pg";
import { attachDatabasePool } from "@neon/functions";

// Neon Function "stats": public, read-only engagement numbers for the /matchmind page and
// brand media kit. Aggregates only, no personal data. DATABASE_URL is injected by Neon.

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
attachDatabasePool(pool);

let cache: { at: number; body: unknown } | null = null;

const app = new Hono();
app.use("*", cors({ origin: "*", allowMethods: ["GET"] }));

app.get("/", async (c) => {
  if (cache && Date.now() - cache.at < 60_000) return c.json(cache.body, 200, { "cache-control": "public, max-age=60" });
  const { rows } = await pool.query(`
    select
      (select count(*) from users)::int as users,
      (select count(*) from predictions)::int as predictions,
      (select count(*) from predictions where created_at > now() - interval '7 days')::int as predictions_7d,
      (select count(distinct user_id) from predictions where created_at > now() - interval '7 days')::int as active_players_7d,
      (select count(*) from events where type = 'share')::int as shares,
      (select count(*) from users where ref_by is not null)::int as referred_signups,
      (select count(*) from matches)::int as matches
  `);
  cache = { at: Date.now(), body: { ...rows[0], generated_at: new Date().toISOString() } };
  return c.json(cache.body, 200, { "cache-control": "public, max-age=60" });
});

app.get("/health", (c) => c.text("ok"));

export default app;
