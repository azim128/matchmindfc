"use server";

import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getAuthUser } from "@/lib/auth/server";
import { normalizePhone } from "@/lib/phone";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { claimGuestFromCookie, ensureAccountUser, getCurrentUser } from "@/lib/session";

const DISPOSABLE = new Set([
  "mailinator.com", "10minutemail.com", "guerrillamail.com", "tempmail.com", "temp-mail.org", "yopmail.com",
  "trashmail.com", "sharklasers.com", "getnada.com", "dispostable.com", "maildrop.cc", "fakeinbox.com",
]);

/** Called before signUp.email on the client: blocks disposable domains and >5 sign-ups/hour per IP. */
export async function preSignupCheck(email: string, phone?: string): Promise<{ ok: boolean; error?: string }> {
  // Check the phone before the account is created, so a typo doesn't leave a half-finished sign-up.
  if (phone && !normalizePhone(phone)) return { ok: false, error: "মোবাইল নম্বর সঠিক না (01XXXXXXXXX)" };
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  if (DISPOSABLE.has(domain)) return { ok: false, error: "এই ইমেইল ডোমেইন চলবে না, অন্য ইমেইল দাও" };
  const ip = await clientIp();
  if (!(await rateLimit(`signup:${ip}`, 5, 3600))) return { ok: false, error: "এক ঘণ্টায় অনেকবার চেষ্টা হয়েছে, পরে চেষ্টা করো" };
  return { ok: true };
}

/** Limit wrong-password attempts: 10 per 15 min per email. Call before signIn.email. */
export async function preLoginCheck(email: string): Promise<{ ok: boolean; error?: string }> {
  const ok = await rateLimit(`login:${email.toLowerCase()}`, 10, 900);
  return ok ? { ok } : { ok, error: "অনেকবার ভুল হয়েছে। ১৫ মিনিট পরে আবার চেষ্টা করো।" };
}

/**
 * After sign-up/sign-in with Neon Auth: create or link the app user row.
 * A phone number given here pulls in that number's guest predictions and points.
 */
export async function linkAccount(input: { phone?: string }) {
  const au = await getAuthUser();
  if (!au) return { ok: false as const, error: "লগইন হয়নি" };
  const phone = input.phone ? normalizePhone(input.phone) : null;
  if (input.phone && !phone) return { ok: false as const, error: "মোবাইল নম্বর সঠিক না" };
  const jar = await cookies();
  const ref = jar.get("mm_ref")?.value;
  const u = await ensureAccountUser(au, {
    phone,
    refBy: ref && /^[0-9a-f-]{36}$/i.test(ref) ? ref : null,
    refSrc: jar.get("mm_src")?.value?.slice(0, 20) ?? null,
  });
  await claimGuestFromCookie(u.id);
  return { ok: true as const, username: u.username };
}

const profileSchema = z.object({
  name: z.string().trim().min(2).max(40),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,20}$/, "ইউজারনেম ৩-২০ অক্ষর: a-z, 0-9, _"),
});

export async function updateProfile(_prev: unknown, form: FormData) {
  const u = await getCurrentUser();
  if (!u || u.via !== "account") return { ok: false, error: "লগইন করো" };
  const parsed = profileSchema.safeParse({ name: form.get("name"), username: form.get("username") });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "ভুল তথ্য" };
  const taken = await db.query.users.findFirst({ where: eq(users.username, parsed.data.username) });
  if (taken && taken.id !== u.id) return { ok: false, error: "এই ইউজারনেম আগেই নেওয়া" };
  await db.update(users).set(parsed.data).where(eq(users.id, u.id));
  return { ok: true, error: null };
}
