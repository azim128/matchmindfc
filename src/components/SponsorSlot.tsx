/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { SponsorView } from "@/lib/queries";
import { SOCIAL } from "@/lib/bn";
import { Impression } from "./Impression";

/** Sponsor creative, or MatchMind's own promo when no sponsor holds the slot. */
export function SponsorSlot({
  sponsor,
  variant,
  matchId,
}: {
  sponsor: SponsorView | null;
  variant: "header" | "match" | "post_predict";
  matchId?: string;
}) {
  if (!sponsor) {
    if (variant === "match") return null;
    return (
      <a href={SOCIAL.youtube} target="_blank" rel="noopener" className="card flex items-center gap-3 p-3 text-sm">
        <img src="/logo-mark.png" alt="" width={32} height={32} />
        <span className="flex-1">MatchMind FC-এর ম্যাচ অ্যানালাইসিস দেখো YouTube-এ</span>
        <span className="text-primary">দেখো →</span>
      </a>
    );
  }
  const href = `/go/${sponsor.id}${matchId ? `?m=${matchId}` : ""}`;
  if (variant === "match") {
    return (
      <Link href={href} prefetch={false} className="flex items-center gap-2 text-xs text-muted">
        <Impression sponsorId={sponsor.id} matchId={matchId} />
        {sponsor.logoUrl && <img src={sponsor.logoUrl} alt="" width={18} height={18} className="rounded" />}
        <span>এই ম্যাচের প্রেডিকশন স্পনসর করেছে <b className="text-text">{sponsor.name}</b></span>
      </Link>
    );
  }
  return (
    <Link href={href} prefetch={false} className="card flex items-center gap-3 p-3 text-sm">
      <Impression sponsorId={sponsor.id} matchId={matchId} />
      {sponsor.logoUrl && <img src={sponsor.logoUrl} alt={sponsor.name} width={36} height={36} className="rounded-lg object-contain" />}
      <span className="flex-1">
        {variant === "header" && <span className="block text-xs text-muted">Powered by</span>}
        <b>{sponsor.name}</b>
        {sponsor.taglineBn && <span className="block text-muted">{sponsor.taglineBn}</span>}
      </span>
      <span className="text-primary">→</span>
    </Link>
  );
}
