"use client";
import { useEffect } from "react";

/** Remembers ?ref=<userId>&src=<platform> for 30 days so sign-ups can be attributed. */
export function RefCapture() {
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const ref = q.get("ref");
    const src = q.get("src");
    const age = 60 * 60 * 24 * 30;
    if (ref && /^[0-9a-f-]{36}$/i.test(ref) && !document.cookie.includes("mm_ref=")) {
      document.cookie = `mm_ref=${ref}; path=/; max-age=${age}; samesite=lax`;
      if (src) document.cookie = `mm_src=${encodeURIComponent(src.slice(0, 20))}; path=/; max-age=${age}; samesite=lax`;
    }
  }, []);
  return null;
}
