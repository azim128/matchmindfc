import { sql } from "drizzle-orm";
import { db } from "@/db";
import { weekStart } from "@/lib/format";

export type AdminUserRow = {
  id: string; name: string; username: string; phone: string | null; email: string | null; is_guest: boolean; role: string;
  is_banned: boolean; ref_src: string | null; referrer: string | null; created_at: string; preds: number; points: number; week_points: number;
};

/** Full player details for the admin (phone and email unmasked). Admin-only callers. */
export async function listAdminUsers(q?: string, limit = 200, sort: "new" | "week" = "new") {
  const like = q ? `%${q}%` : null;
  const res = await db.execute<AdminUserRow>(sql`
    select u.id, u.name, u.username, u.phone, u.email, u.is_guest, u.role, u.is_banned, u.ref_src,
           r.username as referrer, u.created_at,
           count(p.id)::int as preds, coalesce(sum(p.points), 0)::int as points,
           coalesce(sum(p.points) filter (where p.created_at >= ${weekStart()}), 0)::int as week_points
      from users u
      left join users r on r.id = u.ref_by
      left join predictions p on p.user_id = u.id
     where ${like}::text is null or u.name ilike ${like} or u.username ilike ${like} or u.email ilike ${like} or u.phone ilike ${like}
     group by u.id, r.username
     order by ${sort === "week" ? sql`week_points desc, u.created_at` : sql`u.created_at desc`}
     limit ${limit}`);
  return res.rows;
}

/** 01XXXXXXXXX -> 8801XXXXXXXXX for wa.me links. */
export function waNumber(phone: string) {
  const d = phone.replace(/\D/g, "");
  return d.startsWith("880") ? d : d.startsWith("0") ? `88${d}` : d;
}
