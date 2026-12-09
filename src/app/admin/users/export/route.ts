import { getCurrentUser } from "@/lib/session";
import { listAdminUsers } from "@/lib/admin-users";

export const dynamic = "force-dynamic";

const cell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  // Guard against spreadsheet formula injection and quote everything.
  return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export async function GET() {
  const u = await getCurrentUser();
  if (!u || u.via !== "account" || u.role !== "admin") return new Response("Not found", { status: 404 });
  const rows = await listAdminUsers(undefined, 100000);
  const head = ["name", "username", "phone", "email", "type", "source", "referred_by", "predictions", "points", "week_points", "banned", "joined"];
  const lines = rows.map((r) =>
    [r.name, r.username, r.phone, r.email, r.is_guest ? "guest" : "account", r.ref_src ?? "direct", r.referrer, r.preds, r.points, r.week_points, r.is_banned ? "yes" : "", new Date(r.created_at).toISOString()].map(cell).join(","),
  );
  const date = new Date().toISOString().slice(0, 10);
  return new Response("﻿" + [head.join(","), ...lines].join("\r\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="matchmind-users-${date}.csv"`, "cache-control": "no-store" },
  });
}
