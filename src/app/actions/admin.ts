"use server";

import { eq, inArray, sql } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { competitions, featuredVideos, matches, prizes, rounds, sponsorPlacements, sponsors, teams, users } from "@/db/schema";
import { setResultCore } from "@/lib/results";
import { syncResults } from "@/lib/auto-results";
import { requireAdmin } from "@/lib/session";
import { uploadImage } from "@/lib/storage";
import { isMcpAdmin } from "@/lib/admin-context";

type R = { ok: boolean; error?: string | null; message?: string };

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
};
const bool = (f: FormData, k: string) => f.get(k) === "on" || f.get(k) === "true";

async function guard(): Promise<R | null> {
  if (isMcpAdmin()) return null;
  try {
    await requireAdmin();
    return null;
  } catch {
    return { ok: false, error: "শুধু অ্যাডমিন" };
  }
}

async function maybeUpload(f: FormData, key: string, folder: string) {
  const file = f.get(key);
  if (file instanceof File && file.size > 0) return uploadImage(file, folder);
  return null;
}

/** New image URL, `null` when the admin removed it, or `undefined` to leave it unchanged. */
async function imageField(f: FormData, key: string, folder: string): Promise<string | null | undefined> {
  const up = await maybeUpload(f, key, folder);
  if (up) return up;
  if (f.get(`${key}Remove`) === "1") return null;
  return undefined;
}

/** Dhaka local "YYYY-MM-DDTHH:mm" from <input type=datetime-local> → UTC Date. */
function dhakaLocalToUtc(v: string) {
  const d = new Date(`${v}:00+06:00`);
  if (Number.isNaN(d.getTime())) throw new Error("bad date");
  return d;
}

function bust() {
  revalidateTag("matches", { expire: 0 });
  revalidateTag("leaderboard", { expire: 0 });
}

// ---------- Matches ----------

const matchSchema = z.object({
  competitionId: z.string().uuid(),
  homeTeamId: z.string().uuid(),
  awayTeamId: z.string().uuid(),
  kickoff: z.string().min(10),
});

export async function upsertMatch(_p: unknown, f: FormData): Promise<R> {
  const g = await guard();
  if (g) return g;
  const parsed = matchSchema.safeParse({
    competitionId: str(f, "competitionId"),
    homeTeamId: str(f, "homeTeamId"),
    awayTeamId: str(f, "awayTeamId"),
    kickoff: str(f, "kickoff"),
  });
  if (!parsed.success) return { ok: false, error: "লিগ, দুই দল আর কিকঅফ দাও" };
  if (parsed.data.homeTeamId === parsed.data.awayTeamId) return { ok: false, error: "দুই দল আলাদা হতে হবে" };
  const kickoffAt = dhakaLocalToUtc(parsed.data.kickoff);
  const [h, a] = await Promise.all([
    db.query.teams.findFirst({ where: eq(teams.id, parsed.data.homeTeamId) }),
    db.query.teams.findFirst({ where: eq(teams.id, parsed.data.awayTeamId) }),
  ]);
  const values = {
    competitionId: parsed.data.competitionId,
    homeTeamId: parsed.data.homeTeamId,
    awayTeamId: parsed.data.awayTeamId,
    kickoffAt,
    isFeatured: bool(f, "isFeatured"),
    videoUrl: str(f, "videoUrl"),
    previewBn: str(f, "previewBn"),
    sponsorId: str(f, "sponsorId"),
    roundId: str(f, "roundId"),
    status: (str(f, "status") as "scheduled" | "postponed" | "live" | null) ?? "scheduled",
  };
  const id = str(f, "id");
  if (id) {
    await db.update(matches).set(values).where(eq(matches.id, id));
  } else {
    // Date in the slug is the Bangladesh date fans see, not the UTC one.
    const base = `${h!.shortName}-vs-${a!.shortName}-${new Date(kickoffAt.getTime() + 6 * 3600_000).toISOString().slice(0, 10)}`.toLowerCase().replace(/[^a-z0-9-]/g, "");
    await db.insert(matches).values({ ...values, slug: base }).onConflictDoUpdate({ target: matches.slug, set: values });
  }
  bust();
  revalidatePath("/admin/matches");
  return { ok: true, message: "সেভ হয়েছে" };
}

/**
 * Set the final score and (re)calculate every prediction's points in one transaction.
 * Idempotent: running it again with corrected scores recalculates everything.
 */
export async function setResult(_p: unknown, f: FormData): Promise<R> {
  const g = await guard();
  if (g) return g;
  const parsed = z
    .object({ matchId: z.string().uuid(), home: z.coerce.number().int().min(0).max(20), away: z.coerce.number().int().min(0).max(20) })
    .safeParse({ matchId: str(f, "matchId"), home: str(f, "home"), away: str(f, "away") });
  if (!parsed.success) return { ok: false, error: "স্কোর ০-২০ এর মধ্যে দাও" };
  const { matchId, home, away } = parsed.data;
  const updated = await setResultCore(matchId, home, away);
  bust();
  revalidatePath("/admin/results");
  return { ok: true, message: `ফলাফল সেভ, ${updated}টা প্রেডিকশনের পয়েন্ট হিসাব হয়েছে` };
}

export async function syncResultsNow(): Promise<R> {
  const g = await guard();
  if (g) return g;
  const r = await syncResults({ force: true });
  revalidatePath("/admin/results");
  if (!r.ok) return { ok: false, error: r.reason === "FOOTBALL_DATA_TOKEN is not set" ? "FOOTBALL_DATA_TOKEN সেট করা নেই" : `আনতে পারিনি: ${r.reason}` };
  if (!r.checked) return { ok: true, message: "এখন কোনো ম্যাচ চলছে না" };
  const parts = [`${r.checked}টা ম্যাচ দেখা হয়েছে`];
  if (r.live) parts.push(`${r.live}টা চলছে`);
  if (r.finished.length) parts.push(`${r.finished.length}টার ফল বসেছে`);
  if (r.unmatched.length) parts.push(`মেলেনি: ${r.unmatched.join(", ")}`);
  return { ok: true, message: parts.join(", ") };
}

// ---------- Batches (rounds) ----------

function slugify(v: string) {
  return v
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export async function upsertRound(_p: unknown, f: FormData): Promise<R> {
  const g = await guard();
  if (g) return g;
  const titleBn = str(f, "titleBn");
  if (!titleBn) return { ok: false, error: "ব্যাচের নাম দাও (যেমন UCL নাইট ৬)" };
  const titleEn = str(f, "titleEn");
  const slugIn = str(f, "slug") ?? (titleEn ? slugify(titleEn) : null);
  if (!slugIn) return { ok: false, error: "ইংরেজি নাম বা slug দাও (লিংকের জন্য)" };
  const values = {
    titleBn,
    titleEn,
    subtitleBn: str(f, "subtitleBn"),
    slug: slugify(slugIn),
    competitionId: str(f, "competitionId"),
    sponsorId: str(f, "sponsorId"),
    isFeatured: bool(f, "isFeatured"),
    sortOrder: Number(str(f, "sortOrder") ?? 0),
  };
  try {
    const id = str(f, "id");
    let roundId = id;
    if (id) await db.update(rounds).set(values).where(eq(rounds.id, id));
    else roundId = (await db.insert(rounds).values(values).returning({ id: rounds.id }))[0].id;
    // Matches ticked in the form belong to this batch; unticked ones leave it.
    const picked = f.getAll("matchIds").map(String).filter((x) => /^[0-9a-f-]{36}$/i.test(x));
    await db.update(matches).set({ roundId: null }).where(eq(matches.roundId, roundId!));
    if (picked.length) await db.update(matches).set({ roundId }).where(inArray(matches.id, picked));
  } catch (e) {
    const msg = (e as Error).message;
    return { ok: false, error: msg.includes("rounds_slug_unique") ? "এই slug আগেই আছে, অন্যটা দাও" : msg };
  }
  bust();
  revalidatePath("/admin/rounds");
  return { ok: true, message: "ব্যাচ সেভ হয়েছে" };
}

// ---------- Teams & competitions ----------

export async function upsertTeam(_p: unknown, f: FormData): Promise<R> {
  const g = await guard();
  if (g) return g;
  const nameEn = str(f, "nameEn"), nameBn = str(f, "nameBn"), shortName = str(f, "shortName");
  if (!nameEn || !nameBn || !shortName) return { ok: false, error: "সব নাম দাও" };
  try {
    const logoUrl = await imageField(f, "logo", "teams");
    const values = { nameEn, nameBn, shortName: shortName.toUpperCase().slice(0, 4), color: str(f, "color") ?? "#22C55E", ...(logoUrl !== undefined ? { logoUrl } : {}) };
    const id = str(f, "id");
    if (id) await db.update(teams).set(values).where(eq(teams.id, id));
    else await db.insert(teams).values(values);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  revalidateTag("teams", { expire: 0 });
  revalidateTag("matches", { expire: 0 });
  revalidatePath("/admin/teams");
  return { ok: true, message: "সেভ হয়েছে" };
}

export async function upsertCompetition(_p: unknown, f: FormData): Promise<R> {
  const g = await guard();
  if (g) return g;
  const nameEn = str(f, "nameEn"), nameBn = str(f, "nameBn"), slug = str(f, "slug");
  if (!nameEn || !nameBn || !slug) return { ok: false, error: "সব ঘর পূরণ করো" };
  try {
    const logoUrl = await imageField(f, "logo", "competitions");
    const values = { nameEn, nameBn, slug: slug.toLowerCase(), ...(logoUrl !== undefined ? { logoUrl } : {}) };
    const id = str(f, "id");
    if (id) await db.update(competitions).set(values).where(eq(competitions.id, id));
    else await db.insert(competitions).values(values);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  revalidateTag("teams", { expire: 0 });
  revalidatePath("/admin/teams");
  return { ok: true, message: "সেভ হয়েছে" };
}

// ---------- Sponsors ----------

export async function upsertSponsor(_p: unknown, f: FormData): Promise<R> {
  const g = await guard();
  if (g) return g;
  const name = str(f, "name");
  if (!name) return { ok: false, error: "ব্র্যান্ডের নাম দাও" };
  try {
    const logoUrl = await imageField(f, "logo", "sponsors");
    const from = str(f, "activeFrom"), to = str(f, "activeTo");
    const values = {
      name,
      linkUrl: str(f, "linkUrl"),
      taglineBn: str(f, "taglineBn"),
      isActive: bool(f, "isActive"),
      activeFrom: from ? dhakaLocalToUtc(`${from}T00:00`) : null,
      activeTo: to ? dhakaLocalToUtc(`${to}T23:59`) : null,
      ...(logoUrl !== undefined ? { logoUrl } : {}),
    };
    const id = str(f, "id");
    if (id) await db.update(sponsors).set(values).where(eq(sponsors.id, id));
    else await db.insert(sponsors).values(values);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  revalidatePath("/admin/sponsors");
  return { ok: true, message: "সেভ হয়েছে" };
}

export async function upsertPlacement(_p: unknown, f: FormData): Promise<R> {
  const g = await guard();
  if (g) return g;
  const sponsorId = str(f, "sponsorId"), slot = str(f, "slot");
  if (!sponsorId || !slot) return { ok: false, error: "স্পনসর আর স্লট বাছো" };
  await db.insert(sponsorPlacements).values({
    sponsorId,
    slot: slot as "header",
    matchId: str(f, "matchId"),
    priority: Number(str(f, "priority") ?? 0),
  });
  revalidatePath("/admin/sponsors");
  return { ok: true, message: "স্লট যোগ হয়েছে" };
}

export async function deletePlacement(id: string): Promise<R> {
  const g = await guard();
  if (g) return g;
  await db.delete(sponsorPlacements).where(eq(sponsorPlacements.id, id));
  revalidatePath("/admin/sponsors");
  return { ok: true };
}

// ---------- Prizes ----------

export async function upsertPrize(_p: unknown, f: FormData): Promise<R> {
  const g = await guard();
  if (g) return g;
  const titleBn = str(f, "titleBn"), periodType = str(f, "periodType") as "week" | "month" | "round" | null;
  if (!titleBn || !periodType || !["week", "month", "round"].includes(periodType)) return { ok: false, error: "শিরোনাম আর ধরন দাও" };
  let periodStart = str(f, "periodStart");
  let roundId: string | null = null;
  if (periodType === "round") {
    roundId = str(f, "roundId");
    if (!roundId) return { ok: false, error: "কোন ব্যাচের পুরস্কার, সেটা বেছে নাও" };
    const first = await db.execute<{ d: string | null }>(sql`
      select to_char(min(kickoff_at) at time zone 'Asia/Dhaka', 'YYYY-MM-DD') as d from matches where round_id = ${roundId}`);
    periodStart = first.rows[0]?.d ?? new Date().toISOString().slice(0, 10);
  } else {
    if (!periodStart) return { ok: false, error: "সপ্তাহ বা মাস বেছে নাও" };
    // Snap to the start of the period: week = Friday (Dhaka week), month = the 1st.
    const d = new Date(`${periodStart}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return { ok: false, error: "তারিখটা ঠিক নেই" };
    if (periodType === "week") d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 2) % 7));
    else d.setUTCDate(1);
    periodStart = d.toISOString().slice(0, 10);
  }
  try {
    const imageUrl = await imageField(f, "image", "prizes");
    const values = {
      titleBn,
      periodStart,
      periodType,
      roundId,
      descriptionBn: str(f, "descriptionBn"),
      sponsorId: str(f, "sponsorId"),
      winnerUserId: str(f, "winnerUserId"),
      ...(imageUrl !== undefined ? { imageUrl } : {}),
    };
    const id = str(f, "id");
    if (id) await db.update(prizes).set(values).where(eq(prizes.id, id));
    else await db.insert(prizes).values(values);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  bust();
  revalidatePath("/admin/prizes");
  revalidatePath("/leaderboard");
  return { ok: true, message: "সেভ হয়েছে" };
}

export async function deletePrize(id: string): Promise<R> {
  const g = await guard();
  if (g) return g;
  await db.delete(prizes).where(eq(prizes.id, id));
  bust();
  revalidatePath("/admin/prizes");
  revalidatePath("/leaderboard");
  return { ok: true, message: "মুছে ফেলা হয়েছে" };
}

// ---------- Videos ----------

export async function upsertVideo(_p: unknown, f: FormData): Promise<R> {
  const g = await guard();
  if (g) return g;
  const url = str(f, "url"), titleBn = str(f, "titleBn");
  if (!url || !titleBn) return { ok: false, error: "লিংক আর শিরোনাম দাও" };
  const platform = /facebook\.com|fb\.watch/.test(url) ? "facebook" : "youtube";
  const values = {
    url,
    titleBn,
    platform: platform as "youtube" | "facebook",
    thumbnailUrl: str(f, "thumbnailUrl"),
    sortOrder: Number(str(f, "sortOrder") ?? 0),
    isActive: bool(f, "isActive"),
  };
  const id = str(f, "id");
  if (id) await db.update(featuredVideos).set(values).where(eq(featuredVideos.id, id));
  else await db.insert(featuredVideos).values(values);
  revalidateTag("videos", { expire: 0 });
  revalidatePath("/admin/videos");
  return { ok: true, message: "সেভ হয়েছে" };
}

// ---------- Users ----------

export async function setBan(userId: string, banned: boolean): Promise<R> {
  const g = await guard();
  if (g) return g;
  await db.update(users).set({ isBanned: banned }).where(eq(users.id, userId));
  revalidateTag("leaderboard", { expire: 0 });
  revalidatePath("/admin/users");
  return { ok: true };
}

// ---------- Email ----------

export async function sendTestEmail(_p: unknown, f: FormData): Promise<R> {
  void f;
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "শুধু অ্যাডমিন" };
  }
  if (!admin.email) return { ok: false, error: "তোমার অ্যাকাউন্টে ইমেইল নেই" };
  const { codeEmail, sendEmail } = await import("@/lib/email");
  const r = await sendEmail({ to: admin.email, ...codeEmail("forget-password", "123456", admin.name) });
  return r.ok
    ? { ok: true, message: `টেস্ট ইমেইল গেছে ${admin.email}-এ (id ${r.id})। ইনবক্স আর স্প্যাম দুটোই দেখো।` }
    : { ok: false, error: `Resend: ${r.error}` };
}

// ---------- Contact messages ----------

export async function setMessageStatus(id: string, status: "new" | "done"): Promise<R> {
  const g = await guard();
  if (g) return g;
  const { contactMessages } = await import("@/db/schema");
  await db.update(contactMessages).set({ status }).where(eq(contactMessages.id, id));
  revalidatePath("/admin/messages");
  revalidatePath("/admin");
  return { ok: true };
}

// ---------- Bulk team logos ----------

const norm = (v: string) => v.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/\b(fc|cf|ac|afc|sc|club|de|the)\b/g, "").replace(/[^a-z0-9]/g, "");

// Common nicknames in logo file names.
const ALIASES: Record<string, string> = {
  manutd: "manchesterunited", manunited: "manchesterunited", mufc: "manchesterunited", mancity: "manchestercity", mcfc: "manchestercity",
  spurs: "tottenhamhotspur", bayernmunchen: "bayernmunich", fcbayern: "bayernmunich", atleti: "atleticomadrid", leverkusen: "bayerleverkusen",
  bvb: "borussiadortmund", psg: "parissaintgermain", barca: "barcelona", juve: "juventus", leipzig: "rbleipzig", rbl: "rbleipzig",
};

/** Upload several logo files at once; each file name (e.g. "real-madrid.png", "ARS.png") picks its team. */
export async function bulkTeamLogos(_p: unknown, f: FormData): Promise<R & { matched?: string[]; unmatched?: string[] }> {
  const g = await guard();
  if (g) return g;
  const files = f.getAll("logos").filter((x): x is File => x instanceof File && x.size > 0);
  if (!files.length) return { ok: false, error: "লোগো ফাইল বাছো" };
  const all = await db.select({ id: teams.id, nameEn: teams.nameEn, shortName: teams.shortName }).from(teams);
  const matched: string[] = [], unmatched: string[] = [];
  for (const file of files) {
    const raw = norm(file.name.replace(/\.[^.]+$/, "").replace(/_/g, " "));
    const base = ALIASES[raw] ?? raw;
    const team =
      all.find((t) => norm(t.nameEn) === base || norm(t.shortName) === base) ??
      all.find((t) => base.length >= 4 && (norm(t.nameEn).includes(base) || base.includes(norm(t.nameEn))));
    if (!team) {
      unmatched.push(file.name);
      continue;
    }
    try {
      const url = await uploadImage(file, "teams");
      await db.update(teams).set({ logoUrl: url }).where(eq(teams.id, team.id));
      matched.push(`${file.name} → ${team.nameEn}`);
    } catch (e) {
      unmatched.push(`${file.name} (${(e as Error).message})`);
    }
  }
  bust();
  revalidatePath("/admin/teams");
  return { ok: matched.length > 0, matched, unmatched, message: `${matched.length}টা লোগো বসেছে`, error: matched.length ? null : "কোনো ফাইলের নাম কোনো দলের সাথে মেলেনি" };
}
