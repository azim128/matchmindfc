import "server-only";

// Email through Resend (https://resend.com). RESEND_API_KEY is set in Vercel.
// RESEND_FROM must use a domain verified in Resend, e.g. "MatchMind <no-reply@matchmind.com>".
// Without a verified domain Resend only accepts the test sender onboarding@resend.dev, which can
// only deliver to the Resend account owner's own address.

export const DEFAULT_FROM = "MatchMind <onboarding@resend.dev>";
export const emailFrom = () => process.env.RESEND_FROM?.trim() || DEFAULT_FROM;
export const emailConfigured = () => !!process.env.RESEND_API_KEY;

type Sent = { ok: true; id: string } | { ok: false; status: number; error: string };

export async function sendEmail(msg: { to: string; subject: string; html: string; text: string }): Promise<Sent> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { ok: false, status: 0, error: "RESEND_API_KEY নেই" };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from: emailFrom(), to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text }),
    signal: AbortSignal.timeout(8000),
  });
  const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
  return res.ok && body.id ? { ok: true, id: body.id } : { ok: false, status: res.status, error: body.message ?? `HTTP ${res.status}` };
}

/** Domains on the Resend account. Sending-only keys can't list them (returns null). */
export async function resendDomains(): Promise<{ name: string; status: string }[] | null> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  const res = await fetch("https://api.resend.com/domains", { headers: { authorization: `Bearer ${key}` }, cache: "no-store", signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!res?.ok) return null;
  const body = (await res.json()) as { data?: { name: string; status: string }[] };
  return body.data ?? [];
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Branded email shell: pitch-green header, white body, works in Gmail's dark and light modes. */
export function layout(title: string, bodyHtml: string) {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://matchmindfc.vercel.app";
  return `<!doctype html><html lang="bn"><body style="margin:0;background:#eef5ef;font-family:'Hind Siliguri',Arial,sans-serif;color:#0c3424">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#072619;padding:18px 24px;color:#eef5ef;font-size:20px;font-weight:700">MatchMind <span style="color:#ffd447">প্রেডিক্টর</span></td></tr>
<tr><td style="padding:24px"><h1 style="margin:0 0 12px;font-size:20px">${esc(title)}</h1>${bodyHtml}</td></tr>
<tr><td style="padding:16px 24px;background:#f4f8f5;font-size:12px;color:#5b7a6c">তুমি এই ইমেইল চাওনি? তাহলে এটা এড়িয়ে যাও, কিছু বদলাবে না।<br><a href="${site}" style="color:#0c3424">${site.replace(/^https?:\/\//, "")}</a></td></tr>
</table></td></tr></table></body></html>`;
}

export function codeEmail(kind: "forget-password" | "email-verification" | "sign-in", code: string, name?: string | null) {
  const what = { "forget-password": "পাসওয়ার্ড রিসেট", "email-verification": "ইমেইল যাচাই", "sign-in": "লগইন" }[kind];
  const hi = name ? `হ্যালো ${esc(name)},` : "হ্যালো,";
  const html = layout(`তোমার ${what} কোড`, `<p style="margin:0 0 16px;font-size:15px">${hi} নিচের কোডটা MatchMind-এ বসাও।</p>
<p style="margin:0 0 16px;font-size:34px;font-weight:700;letter-spacing:8px;background:#072619;color:#ffd447;border-radius:12px;padding:14px;text-align:center">${esc(code)}</p>
<p style="margin:0;font-size:13px;color:#5b7a6c">কোডটা কয়েক মিনিট পর বাতিল হয়ে যাবে। কাউকে এই কোড দিও না।</p>`);
  return { subject: `${code} তোমার MatchMind ${what} কোড`, html, text: `${hi} তোমার MatchMind ${what} কোড: ${code}` };
}

export function linkEmail(kind: "forget-password" | "email-verification" | "sign-in", url: string) {
  const what = { "forget-password": "পাসওয়ার্ড রিসেট করো", "email-verification": "ইমেইল যাচাই করো", "sign-in": "লগইন করো" }[kind];
  const html = layout(what, `<p style="margin:0 0 20px;font-size:15px">নিচের বাটনে চাপ দাও।</p>
<p style="margin:0 0 20px"><a href="${esc(url)}" style="display:inline-block;background:#f0444a;color:#fff;text-decoration:none;font-weight:700;border-radius:12px;padding:12px 22px">${what}</a></p>
<p style="margin:0;font-size:12px;color:#5b7a6c;word-break:break-all">বাটন কাজ না করলে এই লিংকটা খোলো: ${esc(url)}</p>`);
  return { subject: `MatchMind: ${what}`, html, text: `${what}: ${url}` };
}
