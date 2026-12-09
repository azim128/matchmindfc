import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { matches } from "@/db/schema";

/**
 * Set a final score and recalculate points for every prediction on that match in one transaction.
 * Idempotent: re-running with a corrected score recalculates everything. Rules match src/lib/scoring.ts.
 */
export async function setResultCore(matchId: string, home: number, away: number, source: "admin" | "auto" = "admin") {
  return db.transaction(async (tx) => {
    await tx
      .update(matches)
      .set({
        homeScore: home,
        awayScore: away,
        status: "finished",
        resultSource: source,
        finishedAt: sql`coalesce(${matches.finishedAt}, now())`,
        resultVersion: sql`${matches.resultVersion} + 1`,
      })
      .where(eq(matches.id, matchId));
    const res = await tx.execute(sql`
      update predictions set points = case
        when home_score = ${home}::int and away_score = ${away}::int then 5
        when sign(home_score - away_score) <> sign(${home}::int - ${away}::int) then 0
        when (home_score - away_score) = (${home}::int - ${away}::int) then 3
        else 2
      end
      where match_id = ${matchId}
    `);
    return res.rowCount ?? 0;
  });
}
