"use client";
import { useSyncExternalStore } from "react";
import { Clock } from "lucide-react";
import { bnTime, toBn } from "@/lib/format";

function subscribeSecond(cb: () => void) {
  const t = setInterval(cb, 1000);
  return () => clearInterval(t);
}
const secondNow = () => Math.floor(Date.now() / 1000) * 1000;

/** Current time, ticking every second on the client; null on the server. */
function useSecond() {
  return useSyncExternalStore(subscribeSecond, secondNow, () => null);
}

const pad = (n: number) => toBn(String(n).padStart(2, "0"));

/** "২ দিন ৪ ঘণ্টা" for far deadlines, a ticking "০১:২০:০৫" clock inside a day. */
function left(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d) return `${toBn(d)} দিন ${toBn(h)} ঘণ্টা`;
  return `${pad(h)}:${pad(m)}:${pad(s % 60)}`;
}

/**
 * How long predictions stay open (they lock at kickoff).
 * `big`: a clock block for a card; otherwise one short line for a list row.
 */
export function Countdown({ kickoff, big = false, className = "" }: { kickoff: string; big?: boolean; className?: string }) {
  const now = useSecond();
  const k = new Date(kickoff);
  if (now === null) return <span className={`block ${big ? "h-[58px]" : "h-4"} ${className}`} aria-hidden="true" />;
  const ms = k.getTime() - now;
  if (ms <= 0) {
    return <span className={`block text-sm font-semibold text-muted ${className}`}>প্রেডিকশন বন্ধ, ম্যাচ শুরু হয়ে গেছে</span>;
  }
  const urgent = ms < 3_600_000;
  if (!big) {
    return (
      <span className={`inline-flex items-center gap-1 font-semibold tabular-nums ${urgent ? "text-danger" : "text-accent"} ${className}`}>
        <Clock size={12} aria-hidden="true" /> বন্ধ হবে {left(ms)} পরে
      </span>
    );
  }
  return (
    <div className={`text-center ${className}`} role="timer" aria-label={`প্রেডিকশন বন্ধ হতে বাকি ${left(ms)}`}>
      <p className="text-xs text-muted">প্রেডিকশন বন্ধ হবে কিকঅফে ({bnTime(k)})। বাকি</p>
      <p className={`font-display text-[26px] font-extrabold leading-tight tabular-nums ${urgent ? "text-danger" : "text-accent"}`}>{left(ms)}</p>
    </div>
  );
}
