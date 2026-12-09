import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth/server";
import { claimGuestFromCookie, ensureAccountUser } from "@/lib/session";

export const dynamic = "force-dynamic";

// Landing page after Google sign-in. The proxy (Neon Auth middleware) completes the OAuth
// verifier exchange before this renders; here we link the app user row and continue.
export default async function Callback({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = (await searchParams).next;
  const au = await getAuthUser();
  if (au) {
    const u = await ensureAccountUser(au);
    // Pages can't change cookies; the guest's predictions still move, the stale cookie is harmless.
    await claimGuestFromCookie(u.id).catch(() => {});
  }
  redirect(next && next.startsWith("/") && !next.startsWith("//") ? next : "/me");
}
