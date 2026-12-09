import { setBan } from "@/app/actions/admin";
import { SmallActionButton } from "@/components/admin/DeleteButton";
import { bnDate, toBn } from "@/lib/format";
import { listAdminUsers, waNumber } from "@/lib/admin-users";

const SRC: Record<string, string> = { facebook: "Facebook", youtube: "YouTube", instagram: "Instagram", whatsapp: "WhatsApp", google: "Google", x: "X", tiktok: "TikTok" };

export default async function AdminUsers({ searchParams }: { searchParams: Promise<{ q?: string; sort?: string }> }) {
  const sp = await searchParams;
  const q = sp.q?.trim();
  const sort = sp.sort === "week" ? "week" : "new";
  const list = await listAdminUsers(q, 200, sort);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-2xl font-bold">ইউজার <span className="text-base font-normal text-muted">({toBn(list.length)}{list.length >= 200 ? "+" : ""})</span></h1>
        <a href="/admin/users/export" className="btn btn-ghost text-sm" download>সব ইউজার ডাউনলোড (CSV)</a>
      </div>
      <form className="flex max-w-xl gap-2">
        <input name="q" defaultValue={q} className="input" placeholder="নাম, ইউজারনেম, ইমেইল বা নম্বর" />
        <select name="sort" defaultValue={sort} className="input w-auto">
          <option value="new">নতুন আগে</option>
          <option value="week">এই সপ্তাহের পয়েন্ট</option>
        </select>
        <button className="btn btn-ghost">খোঁজো</button>
      </form>
      <p className="text-xs text-muted">নম্বর আর ইমেইল শুধু অ্যাডমিন দেখতে পায়। পাসওয়ার্ড ভুলে গেলে ইউজার নিজেই /forgot-password থেকে রিসেট করতে পারে।</p>
      {list.length === 0 ? (
        <p className="card p-4 text-sm text-muted">{q ? "এই নামে কাউকে পাওয়া যায়নি।" : "এখনো কোনো ইউজার নেই।"}</p>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[880px] text-sm">
            <thead className="border-b border-line text-left text-xs text-muted">
              <tr>
                <th className="p-3 font-normal">নাম</th>
                <th className="p-3 font-normal">ফোন</th>
                <th className="p-3 font-normal">ইমেইল</th>
                <th className="p-3 font-normal">উৎস</th>
                <th className="p-3 text-right font-normal">প্রেডিকশন</th>
                <th className="p-3 text-right font-normal">পয়েন্ট (সপ্তাহ)</th>
                <th className="p-3 font-normal">যোগ দিয়েছে</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {list.map((u) => (
                <tr key={u.id} className={u.is_banned ? "opacity-60" : ""}>
                  <td className="p-3">
                    <p className="font-semibold">{u.name} {u.role === "admin" && "🛡️"}</p>
                    <p className="text-xs text-muted">@{u.username} · {u.is_guest ? "গেস্ট" : "অ্যাকাউন্ট"}{u.is_banned && " · ব্যান"}</p>
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    {u.phone ? (
                      <>
                        <a href={`tel:${u.phone}`} className="select-all font-mono">{u.phone}</a>
                        <a href={`https://wa.me/${waNumber(u.phone)}`} target="_blank" rel="noopener noreferrer" className="ml-2 text-xs text-primary">WhatsApp</a>
                      </>
                    ) : <span className="text-muted">-</span>}
                  </td>
                  <td className="p-3">{u.email ? <a href={`mailto:${u.email}`} className="select-all break-all">{u.email}</a> : <span className="text-muted">-</span>}</td>
                  <td className="p-3 text-xs">
                    {SRC[u.ref_src ?? ""] ?? u.ref_src ?? "সরাসরি"}
                    {u.referrer && <p className="text-muted">রেফার: @{u.referrer}</p>}
                  </td>
                  <td className="p-3 text-right">{toBn(u.preds)}</td>
                  <td className="p-3 text-right"><b>{toBn(u.points)}</b> <span className="text-xs text-muted">({toBn(u.week_points)})</span></td>
                  <td className="p-3 whitespace-nowrap text-xs">{bnDate(new Date(u.created_at))}</td>
                  <td className="p-3 text-right">
                    {u.role !== "admin" && (
                      <SmallActionButton label={u.is_banned ? "আনব্যান" : "ব্যান"} className={u.is_banned ? "text-primary" : "text-danger"} onAction={setBan.bind(null, u.id, !u.is_banned)} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
