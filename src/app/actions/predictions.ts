"use server";

import { and, eq, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { matches, predictions, users } from "@/db/schema";
import { bn } from "@/lib/bn";
import { normalizePhone } from "@/lib/phone";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { getCurrentUser, setGuestCookie, uniqueUsername } from "@/lib/session";

export type PredictResult =
  | { ok: true; predictionId: string; txid?: string }
  | { ok: false; error: string; code?: "locked" | "duplicate" | "auth" | "invalid" | "rate" };

const scoreSchema = z.object({
  matchId: z.string().uuid(),
  home: z.number().int().min(0).max(20),
  away: z.number().int().min(0).max(20),
});

/**
 * Insert one prediction. The lock check (now() < kickoff_at) runs in the same SQL statement
 * as the insert, on the database clock, and UNIQUE(user_id, match_id) blocks duplicates.
 * Returns the transaction id so the realtime split can confirm the write.
 */
async function insertPrediction(userId: string, matchId: string, home: number, away: number): Promise<PredictResult> {
  const res = await db.execute<{ id: string; txid: string }>(sql`
    insert into predictions (user_id, match_id, home_score, away_score)
    select ${userId}, m.id, ${home}, ${away}
      from matches m
     where m.id = ${matchId} and m.status = 'scheduled' and now() < m.kickoff_at
    on conflict (user_id, match_id) do nothing
    returning id, pg_current_xact_id()::text as txid
  `);
  const row = res.rows[0];
  if (row) return { ok: true, predictionId: row.id, txid: row.txid };

  const existing = await db.query.predictions.findFirst({
    where: and(eq(predictions.userId, userId), eq(predictions.matchId, matchId)),
    columns: { id: true },
  });
  if (existing) return { ok: false, error: bn.predict.already, code: "duplicate" };
  return { ok: false, error: bn.predict.locked, code: "locked" };
}

/** Signed-in account users, or a guest who already has the cookie. */
export async function submitPrediction(input: { matchId: string; home: number; away: number }): Promise<PredictResult> {
  const parsed = scoreSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: bn.predict.error, code: "invalid" };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "নাম আর নম্বর দাও", code: "auth" };
  if (user.isBanned) return { ok: false, error: bn.predict.error, code: "invalid" };
  const r = await insertPrediction(user.id, parsed.data.matchId, parsed.data.home, parsed.data.away);
  if (r.ok) revalidateTag("leaderboard", "max");
  return r;
}

const guestSchema = scoreSchema.extend({
  name: z.string().trim().min(2).max(40),
  phone: z.string().min(10).max(20),
});

/** Guest flow: name + Bangladeshi mobile. Same number = same player. */
export async function submitGuestPrediction(input: {
  matchId: string;
  home: number;
  away: number;
  name: string;
  phone: string;
}): Promise<PredictResult> {
  const parsed = guestSchema.safeParse(input);
  if (!parsed.success) {
    const nameIssue = parsed.error.issues.some((i) => i.path[0] === "name");
    return { ok: false, error: nameIssue ? bn.predict.badName : bn.predict.error, code: "invalid" };
  }
  const phone = normalizePhone(parsed.data.phone);
  if (!phone) return { ok: false, error: bn.predict.badPhone, code: "invalid" };

  let player = await db.query.users.findFirst({ where: eq(users.phone, phone) });
  if (!player) {
    // At most 20 new numbers per IP per hour.
    const ip = await clientIp();
    if (!(await rateLimit(`guest-new:${ip}`, 20, 3600))) return { ok: false, error: bn.predict.tooMany, code: "rate" };

    const jar = await cookies();
    const ref = jar.get("mm_ref")?.value;
    const refSrc = jar.get("mm_src")?.value;
    const refBy = ref && /^[0-9a-f-]{36}$/i.test(ref) ? ref : null;
    const [created] = await db
      .insert(users)
      .values({
        name: parsed.data.name,
        username: await uniqueUsername(parsed.data.name),
        phone,
        isGuest: true,
        refBy,
        refSrc: refSrc?.slice(0, 20) ?? null,
      })
      .onConflictDoNothing({ target: users.phone })
      .returning();
    player = created ?? (await db.query.users.findFirst({ where: eq(users.phone, phone) }));
  }
  if (!player) return { ok: false, error: bn.predict.error };
  if (player.isBanned) return { ok: false, error: bn.predict.error, code: "invalid" };

  const r = await insertPrediction(player.id, parsed.data.matchId, parsed.data.home, parsed.data.away);
  // Remember this phone's player on this device even when the prediction was a duplicate.
  if (r.ok || r.code === "duplicate") await setGuestCookie(player.id);
  if (r.ok) revalidateTag("leaderboard", "max");
  return r;
}

/** Look up your own predictions from another phone. Scores and points only. 5/min per IP. */
export async function lookupByPhone(phoneInput: string) {
  const ip = await clientIp();
  if (!(await rateLimit(`lookup:${ip}`, 5, 60))) return { ok: false as const, error: bn.predict.tooMany };
  const phone = normalizePhone(phoneInput);
  if (!phone) return { ok: false as const, error: bn.predict.badPhone };
  const rows = await db.execute<{
    home_score: number;
    away_score: number;
    points: number | null;
    slug: string;
    kickoff_at: string;
    home_en: string;
    away_en: string;
  }>(sql`
    select p.home_score, p.away_score, p.points, m.slug, m.kickoff_at, h.name_en as home_en, a.name_en as away_en
      from predictions p
      join users u on u.id = p.user_id
      join matches m on m.id = p.match_id
      join teams h on h.id = m.home_team_id
      join teams a on a.id = m.away_team_id
     where u.phone = ${phone}
     order by m.kickoff_at desc
     limit 50
  `);
  return { ok: true as const, rows: rows.rows };
}

/** Used by the match page after a guest fills the form once: is there a remembered player? */
export async function whoAmI() {
  const u = await getCurrentUser();
  return u ? { name: u.name, username: u.username, via: u.via } : null;
}

export async function matchIsOpen(matchId: string) {
  const m = await db.query.matches.findFirst({ where: eq(matches.id, matchId), columns: { kickoffAt: true, status: true } });
  return Boolean(m && m.status === "scheduled" && m.kickoffAt > new Date());
}
