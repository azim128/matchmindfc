import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { eq, or } from "drizzle-orm";
import { db } from "@/db";
import { users, predictions, type User } from "@/db/schema";
import { getAuthUser, type AuthSessionUser } from "@/lib/auth/server";

// Who is playing? Either a Neon Auth account (linked to a users row) or a guest
// identified by a signed `guest_token` cookie holding their users.id.

const GUEST_COOKIE = "guest_token";
const ONE_YEAR = 60 * 60 * 24 * 365;

function secret() {
  const s = process.env.APP_SECRET ?? process.env.NEON_AUTH_COOKIE_SECRET;
  if (!s || s.length < 32) throw new Error("APP_SECRET (or NEON_AUTH_COOKIE_SECRET) must be 32+ characters");
  return s;
}

export function sign(value: string) {
  const mac = createHmac("sha256", secret()).update(value).digest("base64url");
  return `${value}.${mac}`;
}

export function verify(token: string | undefined): string | null {
  if (!token) return null;
  const i = token.lastIndexOf(".");
  if (i < 1) return null;
  const value = token.slice(0, i);
  const expected = Buffer.from(sign(value).slice(i + 1));
  const got = Buffer.from(token.slice(i + 1));
  if (expected.length !== got.length || !timingSafeEqual(expected, got)) return null;
  return value;
}

export async function setGuestCookie(userId: string) {
  (await cookies()).set(GUEST_COOKIE, sign(userId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: ONE_YEAR,
    path: "/",
  });
}

export async function guestUserIdFromCookie(): Promise<string | null> {
  return verify((await cookies()).get(GUEST_COOKIE)?.value);
}

/** ASCII usernames so they render safely everywhere (URLs, share cards). Bangla names fall back to "fan1234". */
export function slugifyUsername(name: string) {
  const base = name
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9]+/g, "")
    .toLowerCase()
    .slice(0, 16);
  return base.length >= 3 ? base : `fan${Math.floor(1000 + Math.random() * 9000)}`;
}

export async function uniqueUsername(name: string) {
  const base = slugifyUsername(name);
  for (let i = 0; i < 8; i++) {
    const candidate = i === 0 ? base : `${base}${Math.floor(1000 + Math.random() * 9000)}`;
    const hit = await db.query.users.findFirst({ where: eq(users.username, candidate), columns: { id: true } });
    if (!hit) return candidate;
  }
  return `${base}${Date.now().toString(36)}`;
}

function adminEmails() {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Find or create the app users row for a Neon Auth user.
 * Links by auth_user_id, then email, then (optionally) a guest phone so earlier
 * guest predictions move into the new account.
 */
export async function ensureAccountUser(
  au: AuthSessionUser,
  opts: { phone?: string | null; refBy?: string | null; refSrc?: string | null } = {},
): Promise<User> {
  const email = au.email.toLowerCase();
  const role = adminEmails().includes(email) ? "admin" : undefined;

  const existing = await db.query.users.findFirst({
    where: or(eq(users.authUserId, au.id), eq(users.email, email)),
  });
  if (existing) {
    const patch: Partial<User> = {};
    if (!existing.authUserId) patch.authUserId = au.id;
    if (existing.isGuest) patch.isGuest = false;
    if (role && existing.role !== "admin") patch.role = "admin";
    if (!existing.phone && opts.phone) {
      const guest = await db.query.users.findFirst({ where: eq(users.phone, opts.phone) });
      if (guest && guest.isGuest) {
        await mergeGuestInto(guest.id, existing.id);
      } else if (!guest) patch.phone = opts.phone;
    }
    if (Object.keys(patch).length) {
      const [u] = await db.update(users).set(patch).where(eq(users.id, existing.id)).returning();
      return u;
    }
    return existing;
  }

  // A guest with this phone becomes the account (keeps id, predictions and points).
  if (opts.phone) {
    const guest = await db.query.users.findFirst({ where: eq(users.phone, opts.phone) });
    if (guest && guest.isGuest) {
      const [u] = await db
        .update(users)
        .set({ authUserId: au.id, email, isGuest: false, name: au.name || guest.name, ...(role ? { role } : {}) })
        .where(eq(users.id, guest.id))
        .returning();
      return u;
    }
  }

  const [u] = await db
    .insert(users)
    .values({
      authUserId: au.id,
      email,
      name: au.name || email.split("@")[0],
      username: await uniqueUsername(au.name || email.split("@")[0]),
      isGuest: false,
      image: au.image ?? null,
      phone: opts.phone ?? null,
      role: role ?? "user",
      refBy: opts.refBy ?? null,
      refSrc: opts.refSrc ?? null,
    })
    .onConflictDoNothing()
    .returning();
  return u ?? (await db.query.users.findFirst({ where: eq(users.authUserId, au.id) }))!;
}

/** Move a guest's predictions into an account; duplicates for the same match keep the account's. */
async function mergeGuestInto(guestId: string, accountId: string) {
  const guestPreds = await db.query.predictions.findMany({ where: eq(predictions.userId, guestId) });
  for (const p of guestPreds) {
    await db
      .insert(predictions)
      .values({ ...p, id: undefined, userId: accountId })
      .onConflictDoNothing();
  }
  await db.delete(users).where(eq(users.id, guestId));
}

export type CurrentUser = User & { via: "account" | "guest" };

/** The signed-in account user, else the guest from the cookie, else null. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const au = await getAuthUser();
  if (au) {
    const u = await ensureAccountUser(au);
    return { ...u, via: "account" };
  }
  const guestId = await guestUserIdFromCookie();
  if (guestId) {
    const u = await db.query.users.findFirst({ where: eq(users.id, guestId) });
    if (u) return { ...u, via: "guest" };
  }
  return null;
}

export async function requireAdmin(): Promise<User> {
  const u = await getCurrentUser();
  if (!u || u.via !== "account" || u.role !== "admin" || u.isBanned) throw new Error("FORBIDDEN");
  return u;
}
