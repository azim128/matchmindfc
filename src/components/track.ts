"use client";
// Sends analytics events with sendBeacon so they survive navigation.
export function track(e: { type: "share" | "sponsor_impression" | "sponsor_click" | "video_click"; matchId?: string; sponsorId?: string; platform?: string }) {
  try {
    const body = JSON.stringify(e);
    if (navigator.sendBeacon) navigator.sendBeacon("/api/events", new Blob([body], { type: "application/json" }));
    else fetch("/api/events", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true });
  } catch {}
}
