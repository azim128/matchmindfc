import "server-only";
import { createNeonAuth } from "@neon/auth/next/server";

// Neon Auth (Managed Better Auth). NEON_AUTH_BASE_URL is written by `neon deploy`;
// NEON_AUTH_COOKIE_SECRET is app config (openssl rand -base64 32).
// Created lazily so `next build` works before env vars exist.

type NeonAuth = ReturnType<typeof createNeonAuth>;
let instance: NeonAuth | null = null;

export function isAuthConfigured() {
  return Boolean(process.env.NEON_AUTH_BASE_URL && (process.env.NEON_AUTH_COOKIE_SECRET ?? "").length >= 32);
}

export function getAuth(): NeonAuth {
  if (!instance) {
    if (!isAuthConfigured()) {
      throw new Error("Neon Auth is not configured: set NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET (32+ chars).");
    }
    instance = createNeonAuth({
      baseUrl: process.env.NEON_AUTH_BASE_URL!,
      // lax, not the default strict: fans arrive from Facebook/WhatsApp links, and a strict
      // cookie is not sent on that first cross-site visit, so they would look signed out.
      cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET!, sessionDataTtl: 300, sameSite: "lax" },
      logLevel: "error",
    });
  }
  return instance;
}

export type AuthSessionUser = { id: string; email: string; name: string; image?: string | null };

/** Current Neon Auth user, or null. Never throws (auth outages shouldn't break public pages). */
export async function getAuthUser(): Promise<AuthSessionUser | null> {
  if (!isAuthConfigured()) return null;
  try {
    const { data } = await getAuth().getSession();
    const u = data?.user;
    return u ? { id: u.id, email: u.email, name: u.name, image: u.image } : null;
  } catch (err) {
    console.error("[auth] getSession failed", err);
    return null;
  }
}

/** Google button appears only once credentials are configured (spec: "শুধু credential যোগ করে redeploy"). */
export const googleEnabled = () => process.env.NEXT_PUBLIC_GOOGLE_LOGIN === "1";
