"use client";
import { bnCountdown } from "@/lib/format";
import { useNow } from "./useClient";

export function Countdown({ kickoff, className }: { kickoff: string; className?: string }) {
  const now = useNow();
  if (now === null) return <span className={className}>&nbsp;</span>;
  return <span className={className}>{bnCountdown(new Date(kickoff).getTime() - now)}</span>;
}
