"use server";

import { z } from "zod";
import { db } from "@/db";
import { contactMessages } from "@/db/schema";
import { normalizePhone } from "@/lib/phone";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { getCurrentUser } from "@/lib/session";
import { headers } from "next/headers";
import { KINDS, type ContactState } from "@/lib/contact";



const schema = z.object({
  kind: z.enum(Object.keys(KINDS) as [keyof typeof KINDS, ...(keyof typeof KINDS)[]]),
  name: z.string().trim().min(2, "নাম দাও").max(60),
  contact: z.string().trim().min(5, "ফোন নম্বর বা ইমেইল দাও").max(120),
  company: z.string().trim().max(80).optional(),
  message: z.string().trim().min(10, "বার্তা একটু বিস্তারিত লেখো (অন্তত ১০ অক্ষর)").max(2000, "বার্তা ২০০০ অক্ষরের মধ্যে রাখো"),
  pageUrl: z.string().max(300).optional(),
});

/** Saves a contact message and emails the admins (best effort). 3 per 10 minutes per IP. */
export async function sendContact(_p: ContactState, f: FormData): Promise<ContactState> {
  // Bots fill every field; people never see this one.
  if (String(f.get("website") ?? "")) return { ok: true };

  const parsed = schema.safeParse({
    kind: f.get("kind"),
    name: f.get("name"),
    contact: f.get("contact"),
    company: String(f.get("company") ?? "") || undefined,
    message: f.get("message"),
    pageUrl: (await headers()).get("referer")?.slice(0, 300) || undefined,
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "সব ঘর ঠিকমতো পূরণ করো" };
  const d = parsed.data;

  const raw = d.contact;
  const phone = normalizePhone(raw);
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw) ? raw.toLowerCase() : null;
  if (!phone && !email) return { ok: false, error: "সঠিক মোবাইল নম্বর (01XXXXXXXXX) বা ইমেইল দাও" };

  if (!(await rateLimit(`contact:${await clientIp()}`, 3, 600))) {
    return { ok: false, error: "অল্প সময়ে অনেক বার্তা গেছে। ১০ মিনিট পরে আবার চেষ্টা করো।" };
  }

  const user = await getCurrentUser().catch(() => null);
  const [row] = await db
    .insert(contactMessages)
    .values({ kind: d.kind, name: d.name, contact: phone ?? email!, company: d.kind === "brand" ? d.company ?? null : null, message: d.message, pageUrl: d.pageUrl ?? null, userId: user?.id ?? null })
    .returning({ id: contactMessages.id });

  await notifyAdmins({ ...d, contact: phone ?? email!, id: row.id }).catch((e) => console.error("[contact] notify failed", e));
  return { ok: true };
}

async function notifyAdmins(m: { id: string; kind: keyof typeof KINDS; name: string; contact: string; company?: string; message: string }) {
  const { emailConfigured, layout, sendEmail } = await import("@/lib/email");
  if (!emailConfigured()) return;
  const to = (process.env.CONTACT_TO ?? process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim()).find((s) => s && !s.endsWith(".test"));
  if (!to) return;
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://matchmindfc.vercel.app";
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const html = layout(`নতুন বার্তা: ${KINDS[m.kind]}`, `
<p style="margin:0 0 6px"><b>${esc(m.name)}</b>${m.company ? ` (${esc(m.company)})` : ""}</p>
<p style="margin:0 0 14px;color:#5b7a6c">${esc(m.contact)}</p>
<p style="margin:0 0 18px;white-space:pre-wrap;font-size:15px">${esc(m.message)}</p>
<p style="margin:0"><a href="${site}/admin/messages" style="color:#0c3424;font-weight:700">অ্যাডমিনে সব বার্তা দেখো</a></p>`);
  await sendEmail({ to, subject: `MatchMind: ${KINDS[m.kind]} - ${m.name}`, html, text: `${KINDS[m.kind]}\n${m.name}${m.company ? ` (${m.company})` : ""}\n${m.contact}\n\n${m.message}\n\n${site}/admin/messages` });
}
