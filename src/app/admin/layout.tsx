import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { AdminNav } from "@/components/admin/AdminNav";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const u = await getCurrentUser();
  if (!u || u.via !== "account") redirect("/login?next=/admin");
  if (u.role !== "admin") {
    return <p className="card mx-auto max-w-md p-6 text-center text-muted">এই পেজ শুধু অ্যাডমিনের জন্য। ({u.email})</p>;
  }
  return (
    <div className="space-y-4 lg:flex lg:gap-10 lg:space-y-0">
      <AdminNav />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
