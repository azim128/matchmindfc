"use client";
import { useEffect } from "react";

const DAY = 60 * 60 * 24;

/** Where did this visitor come from? Explicit ?src / utm_source wins, then the referrer, then in-app browser hints. */
function detectSource(q: URLSearchParams): string {
  const tag = (q.get("src") || q.get("utm_source") || "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 20);
  if (tag) return tag;
  let host = "";
  try {
    host = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : "";
  } catch {
    /* bad referrer */
  }
  if (host && host === location.hostname) host = "";
  const ua = navigator.userAgent;
  if (/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/.test(host) || /FBAN|FBAV|FB_IAB|FBIOS/.test(ua)) return "facebook";
  if (/(^|\.)(youtube\.com|youtu\.be)$/.test(host)) return "youtube";
  if (/(^|\.)instagram\.com$/.test(host) || /Instagram/.test(ua)) return "instagram";
  if (/(^|\.)whatsapp\.(com|net)$/.test(host) || /WhatsApp/.test(ua)) return "whatsapp";
  if (/(^|\.)(t\.co|twitter\.com|x\.com)$/.test(host)) return "x";
  if (/(^|\.)tiktok\.com$/.test(host)) return "tiktok";
  if (/(^|\.)google\./.test(host)) return "google";
  if (host) return host.slice(0, 20);
  return "direct";
}

/**
 * Remembers who referred this visitor (?ref=<userId>) and where they came from (first touch, 30 days),
 * so new players can be attributed, and logs one "visit" per browser session for the admin traffic report.
 */
export function RefCapture() {
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const ref = q.get("ref");
    const source = detectSource(q);
    if (ref && /^[0-9a-f-]{36}$/i.test(ref) && !document.cookie.includes("mm_ref=")) {
      document.cookie = `mm_ref=${ref}; path=/; max-age=${30 * DAY}; samesite=lax`;
    }
    if (!document.cookie.includes("mm_src=") && source !== "direct") {
      document.cookie = `mm_src=${encodeURIComponent(source)}; path=/; max-age=${30 * DAY}; samesite=lax`;
    }
    try {
      if (sessionStorage.getItem("mm_visit")) return;
      sessionStorage.setItem("mm_visit", "1");
    } catch {
      /* storage blocked: still count once per page load */
    }
    if (location.pathname.startsWith("/admin")) return;
    const body = JSON.stringify({ type: "visit", platform: source, path: location.pathname.slice(0, 120) });
    if (!navigator.sendBeacon?.("/api/events", new Blob([body], { type: "application/json" }))) {
      fetch("/api/events", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => {});
    }
  }, []);
  return null;
}
