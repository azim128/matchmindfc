import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const tabs = [
  ["/admin", "ড্যাশবোর্ড"],
  ["/admin/rounds", "ব্যাচ"],
  ["/admin/matches", "ম্যাচ"],
  ["/admin/results", "ফলাফল"],
  ["/admin/teams", "দল ও লিগ"],
  ["/admin/sponsors", "স্পনসর"],
  ["/admin/prizes", "পুরস্কার"],
  ["/admin/videos", "ভিডিও"],
  ["/admin/users", "ইউজার"],
] as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const u = await getCurrentUser();
  if (!u || u.via !== "account") redirect("/login?next=/admin");
  if (u.role !== "admin") {
    return <p className="card p-6 text-center text-muted">এই পেজ শুধু অ্যাডমিনের জন্য। ({u.email})</p>;
  }
  return (
    <div className="space-y-4">
      <nav className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {tabs.map(([href, label]) => (
          <Link key={href} href={href} className="shrink-0 rounded-full bg-surface px-4 py-2 text-sm">
            {label}
          </Link>
        ))}
        <Link href="/" className="shrink-0 rounded-full px-4 py-2 text-sm text-muted">← অ্যাপ</Link>
      </nav>
      {children}
    </div>
  );
}
