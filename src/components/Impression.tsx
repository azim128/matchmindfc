"use client";
import { useEffect, useRef } from "react";
import { track } from "./track";

/** Counts one sponsor impression when the slot is actually on screen. */
export function Impression({ sponsorId, matchId }: { sponsorId: string; matchId?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        track({ type: "sponsor_impression", sponsorId, matchId });
        io.disconnect();
      }
    }, { threshold: 0.5 });
    io.observe(el.parentElement ?? el);
    return () => io.disconnect();
  }, [sponsorId, matchId]);
  return <span ref={ref} hidden />;
}
