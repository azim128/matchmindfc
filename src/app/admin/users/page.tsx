import { desc, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { setBan } from "@/app/actions/admin";
import { SmallActionButton } from "@/components/admin/DeleteButton";
import { bnDate, maskPhone } from "@/lib/format";

export default async function AdminUsers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = (await searchParams).q?.trim();
  const list = await db
    .select()
    .from(users)
    .where(q ? or(ilike(users.name, `%${q}%`), ilike(users.username, `%${q}%`), ilike(users.email, `%${q}%`), ilike(users.phone, `%${q}%`)) : undefined)
    .orderBy(desc(users.createdAt))
    .limit(100);
  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold">ইউজার</h1>
      <form className="flex max-w-xl gap-2">
        <input name="q" defaultValue={q} className="input" placeholder="নাম, ইউজারনেম, ইমেইল বা নম্বর" />
        <button className="btn btn-ghost">খোঁজো</button>
      </form>
      <p className="text-xs text-muted">পাসওয়ার্ড ভুলে গেলে ইউজার নিজেই /forgot-password থেকে ইমেইলে কোড নিয়ে রিসেট করতে পারে।</p>
      <ul className="card divide-y divide-line text-sm lg:grid lg:grid-cols-2 lg:divide-y-0 lg:[&>li]:border-b lg:[&>li]:border-line lg:[&>li:nth-child(odd)]:border-r">
        {list.map((u) => (
          <li key={u.id} className="flex items-center gap-2 p-3">
            <div className="flex-1">
              <p className="font-semibold">{u.name} <span className="text-muted">@{u.username}</span> {u.role === "admin" && "🛡️"}</p>
              <p className="text-xs text-muted">
                {u.isGuest ? "গেস্ট" : "অ্যাকাউন্ট"} · {maskPhone(u.phone) || u.email?.replace(/(.{2}).*@/, "$1***@")} · {bnDate(u.createdAt)}
              </p>
            </div>
            {u.role !== "admin" && (
              <SmallActionButton label={u.isBanned ? "আনব্যান" : "ব্যান"} className={u.isBanned ? "text-primary" : "text-danger"} onAction={setBan.bind(null, u.id, !u.isBanned)} />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
