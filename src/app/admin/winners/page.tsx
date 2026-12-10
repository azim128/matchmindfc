/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { toBn } from "@/lib/format";
import { getAllRoundsAdmin } from "@/lib/rounds";
import { getWinners, periodKey, recentWeeks, weekKey, winnersCaption } from "@/lib/winners";
import { CopyText } from "@/components/admin/CopyText";
import { waNumber } from "@/lib/admin-users";

export default async function AdminWinners({ searchParams }: { searchParams: Promise<{ key?: string }> }) {
  const weeks = recentWeeks(6);
  const rounds = (await getAllRoundsAdmin()).filter((r) => r.matches.length);
  const key = (await searchParams).key ?? weekKey();
  const w = await getWinners(key, 10);
  const phones = w?.rows.length
    ? new Map((await db.select({ id: users.id, phone: users.phone, email: users.email }).from(users).where(inArray(users.id, w.rows.slice(0, 3).map((r) => r.userId)))).map((u) => [u.id, u]))
    : new Map();
  const v = w ? `${w.complete ? "f" : "s"}${w.rows.slice(0, 3).map((r) => r.points).join("-")}-${w.matchesDone}` : "";
  const shareUrl = w ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(`${w.url}?src=facebook`)}` : "";

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold">বিজয়ী শেয়ার</h1>
      <form className="flex max-w-xl flex-wrap gap-2">
        <select name="key" defaultValue={key} className="input min-w-0 flex-1">
          <optgroup label="সপ্তাহ">
            {weeks.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
          </optgroup>
          <optgroup label="মাস ও সর্বকাল">
            <option value={periodKey("month")}>এই মাস</option>
            <option value="all">সর্বকালের সেরা</option>
          </optgroup>
          {rounds.length > 0 && (
            <optgroup label="ব্যাচ">
              {rounds.map((r) => <option key={r.id} value={`r-${r.slug}`}>{r.titleBn}</option>)}
            </optgroup>
          )}
        </select>
        <button className="btn btn-ghost">দেখাও</button>
      </form>

      {!w ? (
        <p className="card p-4 text-muted">এই সপ্তাহ বা ব্যাচ পাওয়া যায়নি।</p>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          <section className="card space-y-3 p-4">
            <h2 className="font-bold">ছবি</h2>
            {!w.complete && (
              <p className="rounded-lg border border-accent/50 bg-accent/10 p-2 text-sm">
                এখনো সব ম্যাচ শেষ হয়নি ({toBn(w.matchesDone)}/{toBn(w.matchesTotal)})। ছবিতে &quot;SO FAR&quot; লেখা থাকবে। চূড়ান্ত বিজয়ী ঘোষণা সব ম্যাচ শেষ হলে দাও।
              </p>
            )}
            <img src={`/w/${w.key}/card?format=square&v=${v}`} alt="বিজয়ী ছবি" width={1080} height={1080} className="w-full max-w-md rounded-xl border border-line" />
            <div className="flex flex-wrap gap-2">
              <a href={`/w/${w.key}/card?format=square&dl=1&v=${v}`} className="btn btn-primary text-sm">ছবি ডাউনলোড (ফেসবুক পোস্ট)</a>
              <a href={`/w/${w.key}/card?format=story&dl=1&v=${v}`} className="btn btn-ghost text-sm">স্টোরির ছবি</a>
              <a href={`/w/${w.key}/card?format=og&dl=1&v=${v}`} className="btn btn-ghost text-sm">চওড়া ছবি</a>
            </div>
          </section>

          <section className="card space-y-3 p-4">
            <h2 className="font-bold">ফেসবুকে পোস্ট</h2>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
              <li>ছবি ডাউনলোড করো, নিচের ক্যাপশন কপি করো।</li>
              <li>পেজে নতুন পোস্টে ছবি দিয়ে ক্যাপশন পেস্ট করে পাবলিশ করো।</li>
            </ol>
            <CopyText value={winnersCaption(w)} rows={12} />
            <p className="text-sm text-muted">অথবা শুধু লিংক শেয়ার করো, ফেসবুক নিজেই ছবিসহ প্রিভিউ দেখাবে:</p>
            <div className="flex flex-wrap gap-2">
              <a href={shareUrl} target="_blank" rel="noopener noreferrer" className="btn text-sm text-white" style={{ background: "#1877F2" }}>Facebook-এ লিংক শেয়ার</a>
              <Link href={`/w/${w.key}`} target="_blank" className="btn btn-ghost text-sm">পাবলিক পেজ দেখো</Link>
            </div>
          </section>

          <section className="card overflow-x-auto p-4 xl:col-span-2">
            <h2 className="mb-2 font-bold">র‍্যাংকিং (সেরা ১০)</h2>
            {w.rows.length ? (
              <table className="w-full min-w-[560px] text-sm">
                <thead className="text-left text-xs text-muted">
                  <tr><th className="pb-2 font-normal">#</th><th className="pb-2 font-normal">নাম</th><th className="pb-2 font-normal">যোগাযোগ</th><th className="pb-2 text-right font-normal">একদম সঠিক</th><th className="pb-2 text-right font-normal">ম্যাচ</th><th className="pb-2 text-right font-normal">পয়েন্ট</th></tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {w.rows.map((r) => {
                    const c = phones.get(r.userId) as { phone: string | null; email: string | null } | undefined;
                    return (
                      <tr key={r.userId}>
                        <td className="py-2 font-bold">{toBn(r.rank)}</td>
                        <td className="py-2"><b>{r.name}</b> <span className="text-muted">@{r.username}</span></td>
                        <td className="py-2 text-xs">
                          {c?.phone ? (
                            <>
                              <a href={`tel:${c.phone}`} className="font-mono">{c.phone}</a>{" "}
                              <a href={`https://wa.me/${waNumber(c.phone)}`} target="_blank" rel="noopener noreferrer" className="text-primary">WhatsApp</a>
                            </>
                          ) : c?.email ?? (r.rank <= 3 ? "-" : "")}
                        </td>
                        <td className="py-2 text-right">{toBn(r.exact)}</td>
                        <td className="py-2 text-right">{toBn(r.played)}</td>
                        <td className="py-2 text-right font-display text-lg font-bold text-accent">{toBn(r.points)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <p className="text-sm text-muted">এখনো কোনো ফলাফল আসেনি।</p>
            )}
            <p className="mt-2 text-xs text-muted">পয়েন্ট সমান হলে: বেশি একদম সঠিক স্কোর, তারপর বেশি ম্যাচ, তারপর যে আগে যোগ দিয়েছে। অ্যাডমিন অ্যাকাউন্ট গোনা হয় না।</p>
          </section>
        </div>
      )}
    </div>
  );
}
