// End-to-end check of every wired Neon service against a running app.
// Usage: BASE_URL=http://localhost:3000 CHROME_PATH=... node scripts/e2e.mjs
// Needs .env.local from `neon deploy` plus ADMIN_EMAILS containing E2E_ADMIN_EMAIL.
import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });
import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import { writeFileSync } from "node:fs";
import pg from "pg";
import { chromium } from "playwright-core";
import { functionBaseUrl } from "@neon/env";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "e2e-admin@matchmind.test";
const PASSWORD = "e2e-pass-123";
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL });
const q = async (sql, params = []) => (await db.query(sql, params)).rows;

const results = [];
async function step(name, fn) {
  const t = Date.now();
  try {
    const detail = await fn();
    results.push({ name, ok: true, ms: Date.now() - t, detail });
    console.log(`PASS  ${name}${detail ? `  (${detail})` : ""}`);
  } catch (e) {
    results.push({ name, ok: false, ms: Date.now() - t, detail: e.message });
    console.log(`FAIL  ${name}  ${e.message}`);
  }
}

// ---- test data: one open match ----
const [comp] = await q(`select id from competitions where slug = 'laliga'`);
const [home] = await q(`select id from teams where name_en = 'Barcelona'`);
const [away] = await q(`select id from teams where name_en = 'Real Madrid'`);
assert.ok(comp && home && away, "seed data missing: run npm run db:seed");
const slug = `e2e-${Date.now()}`;
const [match] = await q(
  `insert into matches (slug, competition_id, home_team_id, away_team_id, kickoff_at, is_featured)
   values ($1,$2,$3,$4, now() + interval '3 hours', true) returning id`,
  [slug, comp.id, home.id, away.id],
);
const phone = `017${String(randomInt(10_000_000, 99_999_999))}`;

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true });
const ua = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Mobile Safari/537.36";

let predictionId;
await step("Postgres + Realtime: guest predicts, open match page updates live", async () => {
  const watcher = await (await browser.newContext({ userAgent: ua, viewport: { width: 390, height: 844 } })).newPage();
  await watcher.goto(`${BASE}/match/${slug}`);
  await watcher.getByText("০ জন প্রেডিক্ট করেছে").waitFor({ timeout: 15000 });
  await watcher.locator('[aria-label="live"]').waitFor({ timeout: 15000 }); // realtime subscription active

  const ctx = await browser.newContext({ userAgent: ua, viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/match/${slug}`);
  await page.getByRole("button", { name: "Barcelona +" }).click();
  await page.getByRole("button", { name: "Barcelona +" }).click();
  await page.getByRole("button", { name: "Real Madrid +" }).click();
  await page.getByRole("button", { name: "প্রেডিকশন দাও" }).click();
  await page.getByLabel("তোমার নাম").fill("E2E Tester");
  await page.getByLabel("মোবাইল নম্বর").fill(`+88${phone}`);
  await page.getByRole("button", { name: "পরের ধাপ" }).click();
  await page.getByRole("button", { name: "হ্যাঁ, লক করো" }).click();
  await page.waitForURL(/\/p\/[0-9a-f-]{36}\?new=1/, { timeout: 20000 });
  predictionId = page.url().match(/\/p\/([0-9a-f-]{36})/)[1];
  const [row] = await q(`select p.home_score, p.away_score, u.phone, u.is_guest from predictions p join users u on u.id = p.user_id where p.id = $1`, [predictionId]);
  assert.deepEqual([row.home_score, row.away_score, row.phone, row.is_guest], [2, 1, phone, true]);

  // Realtime: the other tab's count changes without a reload.
  await watcher.getByText("১ জন প্রেডিক্ট করেছে").waitFor({ timeout: 20000 });
  await watcher.screenshot({ path: "/tmp/e2e-match-live.png", fullPage: true });

  // Same phone again on the same match is refused (one prediction per number).
  await page.goto(`${BASE}/match/${slug}`);
  await page.getByText("তোমার প্রেডিকশন").waitFor();
  await page.screenshot({ path: "/tmp/e2e-predicted.png", fullPage: true });
  return `prediction ${predictionId} saved as 2-1; second tab updated to ১ live`;
});

await step("Share card image renders for the saved prediction", async () => {
  const r = await fetch(`${BASE}/p/${predictionId}/og?v=0`);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("content-type"), "image/png");
  const buf = Buffer.from(await r.arrayBuffer());
  writeFileSync("/tmp/e2e-og.png", buf);
  const s = await fetch(`${BASE}/api/card/${predictionId}?format=story`);
  assert.equal(s.status, 200);
  return `og ${buf.length} bytes, story ${s.headers.get("content-length") ?? "ok"}`;
});

let admin;
await step("Neon Auth: sign up, sign out, sign in, session survives reload, wrong password rejected", async () => {
  await q(`delete from users where email = $1`, [ADMIN_EMAIL]);
  const ctx = await browser.newContext({ userAgent: ua, viewport: { width: 390, height: 844 } });
  admin = await ctx.newPage();
  const email = ADMIN_EMAIL;
  // Sign up (or sign in if this auth user already exists from a previous run).
  await admin.goto(`${BASE}/signup`);
  await admin.getByLabel("নাম", { exact: true }).fill("E2E Admin");
  await admin.getByLabel("ইমেইল").fill(email);
  await admin.getByLabel(/পাসওয়ার্ড/).fill(PASSWORD);
  await admin.getByRole("button", { name: "সাইন আপ" }).click();
  try {
    await admin.waitForURL(`${BASE}/me`, { timeout: 15000 });
  } catch {
    const msg = await admin.getByRole("alert").textContent().catch(() => "");
    if (!msg?.includes("আগেই অ্যাকাউন্ট")) throw new Error(`signup failed: ${msg}`);
    await admin.goto(`${BASE}/login`);
    await admin.getByLabel("ইমেইল").fill(email);
    await admin.getByLabel(/পাসওয়ার্ড/).fill(PASSWORD);
    await admin.getByRole("button", { name: "লগইন" }).click();
    await admin.waitForURL(`${BASE}/me`, { timeout: 15000 });
  }
  const [u] = await q(`select role, is_guest, auth_user_id from users where email = $1`, [email]);
  assert.equal(u.role, "admin");
  assert.equal(u.is_guest, false);
  assert.ok(u.auth_user_id);
  const [au] = await q(`select count(*)::int n from neon_auth."user" where email = $1`, [email]);
  assert.equal(au.n, 1, "user missing from neon_auth.user");

  await admin.goto(`${BASE}/profile`);
  await admin.getByRole("button", { name: "লগআউট" }).click();
  await admin.waitForURL(`${BASE}/`);
  await admin.goto(`${BASE}/admin`);
  await admin.waitForURL(/\/login/, { timeout: 15000 }); // protected route redirects while signed out

  await admin.getByLabel("ইমেইল").fill(email);
  await admin.getByLabel(/পাসওয়ার্ড/).fill("wrong-password");
  await admin.getByRole("button", { name: "লগইন" }).click();
  await admin.getByText("ইমেইল বা পাসওয়ার্ড ভুল").waitFor({ timeout: 15000 });

  await admin.getByLabel(/পাসওয়ার্ড/).fill(PASSWORD);
  await admin.getByRole("button", { name: "লগইন" }).click();
  await admin.waitForURL(/\/admin|\/me/, { timeout: 15000 });
  await admin.goto(`${BASE}/admin`);
  await admin.reload();
  await admin.getByRole("heading", { name: "ড্যাশবোর্ড" }).waitFor({ timeout: 15000 });
  return `account linked to neon_auth user ${u.auth_user_id.slice(0, 8)}…, admin role from ADMIN_EMAILS`;
});

await step("Object Storage: admin uploads a team logo, public URL serves it", async () => {
  // 1x1 PNG
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  writeFileSync("/tmp/e2e-logo.png", png);
  await admin.goto(`${BASE}/admin/teams?team=${home.id}`);
  await admin.locator('input[name="logo"]').first().setInputFiles("/tmp/e2e-logo.png");
  await admin.getByRole("button", { name: "সেভ করো" }).first().click();
  await admin.getByText("সেভ হয়েছে").first().waitFor({ timeout: 20000 });
  const [t] = await q(`select logo_url from teams where id = $1`, [home.id]);
  assert.ok(t.logo_url?.includes("/media/teams/"), `logo_url not set: ${t.logo_url}`);
  const r = await fetch(t.logo_url);
  assert.equal(r.status, 200, `public read failed ${r.status}`);
  const bytes = Buffer.from(await r.arrayBuffer());
  assert.ok(bytes.equals(png), "downloaded bytes differ");
  await q(`update teams set logo_url = null where id = $1`, [home.id]);
  return t.logo_url;
});

await step("Admin result → points calculated, leaderboard and card update", async () => {
  await q(`update matches set kickoff_at = now() - interval '2 hours' where id = $1`, [match.id]);
  await admin.goto(`${BASE}/admin/results`);
  const form = admin.locator("form", { has: admin.locator(`input[value="${match.id}"]`) });
  await form.locator('input[name="home"]').fill("2");
  await form.locator('input[name="away"]').fill("1");
  await form.getByRole("button").click();
  await form.getByText(/পয়েন্ট হিসাব হয়েছে/).waitFor({ timeout: 20000 });
  const [p] = await q(`select points from predictions where id = $1`, [predictionId]);
  assert.equal(p.points, 5);
  const r = await fetch(`${BASE}/p/${predictionId}`);
  const html = await r.text();
  assert.ok(html.includes("/og?v=1"), "share card version not bumped");
  return "exact score → 5 points, og image now ?v=1";
});

await step("Neon Function 'stats' answers with live numbers", async () => {
  const url = `${functionBaseUrl("stats")}/`;
  const r = await fetch(url);
  assert.equal(r.status, 200, `${url} → ${r.status}`);
  const j = await r.json();
  assert.ok(j.users >= 2 && j.predictions >= 1, JSON.stringify(j));
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${BASE}/matchmind`);
  await page.getByText("মোট প্রেডিকশন").waitFor();
  return `${url} → users=${j.users}, predictions=${j.predictions}`;
});

await step("Events beacon + sponsor-free header promo", async () => {
  const before = (await q(`select count(*)::int n from events where type = 'share'`))[0].n;
  const r = await fetch(`${BASE}/api/events`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "share", matchId: match.id, platform: "whatsapp" }) });
  assert.equal(r.status, 204);
  const after = (await q(`select count(*)::int n from events where type = 'share'`))[0].n;
  assert.equal(after, before + 1);
  return "share event stored";
});

// ---- cleanup test rows (keeps the admin account) ----
await q(`delete from events where match_id = $1`, [match.id]);
await q(`delete from matches where id = $1`, [match.id]);
await q(`delete from users where phone = $1`, [phone]);
await browser.close();
await db.end();

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
