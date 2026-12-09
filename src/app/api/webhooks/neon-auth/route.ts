import crypto from "node:crypto";
import { codeEmail, linkEmail, sendEmail } from "@/lib/email";

// Neon Auth (Managed Better Auth) calls this when it needs to send a code or link, if the branch's
// webhook is subscribed to send.otp / send.magic_link. Neon then skips its own email, so we send
// a branded one through Resend. Requests are verified with Neon's Ed25519 detached-JWS signature.

type Jwk = crypto.JsonWebKey & { kid: string };
let jwks: { keys: Jwk[]; at: number } | null = null;

async function keyFor(kid: string) {
  const base = process.env.NEON_AUTH_BASE_URL;
  if (!base) throw new Error("NEON_AUTH_BASE_URL missing");
  const find = () => jwks?.keys.find((k) => k.kid === kid);
  // Refresh on unknown kid, at most once a minute.
  if (!find() && (!jwks || Date.now() - jwks.at > 60_000)) {
    const res = await fetch(`${base}/.well-known/jwks.json`, { cache: "no-store" });
    jwks = { keys: ((await res.json()) as { keys: Jwk[] }).keys, at: Date.now() };
  }
  const jwk = find();
  if (!jwk) throw new Error("unknown key");
  return crypto.createPublicKey({ key: jwk, format: "jwk" });
}

async function verify(raw: string, h: Headers) {
  const sig = h.get("neon-better-auth-signature");
  const kid = h.get("neon-better-auth-signature-kid");
  const ts = h.get("neon-better-auth-timestamp");
  if (!sig || !kid || !ts) throw new Error("missing headers");
  if (Math.abs(Date.now() - Number(ts)) > 5 * 60_000) throw new Error("stale");
  const [head, empty, s] = sig.split(".");
  if (empty !== "") throw new Error("not detached");
  const payloadB64 = Buffer.from(raw, "utf8").toString("base64url");
  const input = `${head}.${Buffer.from(`${ts}.${payloadB64}`, "utf8").toString("base64url")}`;
  if (!crypto.verify(null, Buffer.from(input), await keyFor(kid), Buffer.from(s, "base64url"))) throw new Error("bad signature");
  return JSON.parse(raw) as {
    event_type: string;
    user?: { email?: string; name?: string | null };
    event_data?: { otp_code?: string; otp_type?: string; link_url?: string; link_type?: string; delivery_preference?: string };
  };
}

type Kind = "forget-password" | "email-verification" | "sign-in";
const kind = (v?: string): Kind => (v === "forget-password" || v === "email-verification" ? v : "sign-in");

export async function POST(req: Request) {
  const raw = await req.text();
  let ev;
  try {
    ev = await verify(raw, req.headers);
  } catch (e) {
    console.warn("[neon-auth webhook] rejected:", (e as Error).message);
    return new Response("unauthorized", { status: 401 });
  }
  const to = ev.user?.email;
  if (!to) return new Response(null, { status: 204 });

  let msg;
  if (ev.event_type === "send.otp" && ev.event_data?.otp_code && ev.event_data.delivery_preference !== "sms") {
    msg = codeEmail(kind(ev.event_data.otp_type), ev.event_data.otp_code, ev.user?.name);
  } else if (ev.event_type === "send.magic_link" && ev.event_data?.link_url) {
    msg = linkEmail(kind(ev.event_data.link_type), ev.event_data.link_url);
  } else {
    return new Response(null, { status: 204 });
  }

  const sent = await sendEmail({ to, ...msg });
  if (!sent.ok) {
    // 5xx makes Neon retry (up to 3 attempts within 15 s).
    console.error("[neon-auth webhook] resend failed:", sent.status, sent.error);
    return new Response("send failed", { status: sent.status >= 400 && sent.status < 500 ? 502 : 503 });
  }
  return new Response(null, { status: 200 });
}
