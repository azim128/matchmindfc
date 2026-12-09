import Link from "next/link";
import { Suspense } from "react";
import { bn } from "@/lib/bn";
import { getCompetitions, getFeaturedVideos, getRecentResults, getSponsorForSlot, getUpcomingMatches, getUserPredictionsForMatches, getMatchSponsor } from "@/lib/queries";
import { getCurrentUser } from "@/lib/session";
import { MatchCard, MatchCardSkeleton, MatchHeader } from "@/components/MatchCard";
import { SponsorSlot } from "@/components/SponsorSlot";
import { LiteVideo } from "@/components/LiteVideo";
import { toBn } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ league?: string }> }) {
  const { league } = await searchParams;
  return (
    <div className="space-y-5">
      <Suspense fallback={<div className="skeleton h-16" />}>
        <HeaderSponsor />
      </Suspense>
      <Suspense fallback={<div className="skeleton h-10" />}>
        <LeagueChips active={league} />
      </Suspense>
      <section>
        <h1 className="mb-3 text-xl font-bold">{bn.home.today}</h1>
        <Suspense fallback={<div className="space-y-4"><MatchCardSkeleton /><MatchCardSkeleton /></div>}>
          <MatchList league={league} />
        </Suspense>
      </section>
      <Suspense fallback={<div className="skeleton h-40" />}>
        <Videos />
      </Suspense>
      <Suspense fallback={null}>
        <Results />
      </Suspense>
    </div>
  );
}

async function HeaderSponsor() {
  const s = await getSponsorForSlot("header").catch(() => null);
  return <SponsorSlot sponsor={s} variant="header" />;
}

async function LeagueChips({ active }: { active?: string }) {
  const comps = await getCompetitions();
  const chip = (href: string, label: string, on: boolean) => (
    <Link key={href} href={href} scroll={false} className={`shrink-0 rounded-full px-4 py-2 text-sm ${on ? "bg-primary font-bold text-bg" : "bg-surface text-muted"}`}>
      {label}
    </Link>
  );
  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
      {chip("/", bn.home.all, !active)}
      {comps.map((c) => chip(`/?league=${c.slug}`, c.nameBn, active === c.slug))}
    </div>
  );
}

async function MatchList({ league }: { league?: string }) {
  const [all, user] = await Promise.all([getUpcomingMatches(), getCurrentUser()]);
  const list = league ? all.filter((m) => m.competition.slug === league) : all;
  if (!list.length) return <p className="card p-6 text-center text-muted">{bn.home.noMatches}</p>;
  const preds = user ? await getUserPredictionsForMatches(user.id, list.map((m) => m.id)) : new Map();
  const sponsors = await Promise.all(list.map((m) => getMatchSponsor(m.id, m.sponsorId).catch(() => null)));
  const player = user ? { name: user.name, via: user.via } : null;
  return (
    <div className="space-y-4">
      {list.map((m, i) => {
        const p = preds.get(m.id);
        return (
          <MatchCard
            key={m.id}
            m={m}
            player={player}
            sponsor={sponsors[i]}
            prediction={p ? { id: p.id, homeScore: p.homeScore, awayScore: p.awayScore, points: p.points } : null}
          />
        );
      })}
    </div>
  );
}

async function Videos() {
  const vids = await getFeaturedVideos();
  if (!vids.length) return null;
  return (
    <section>
      <h2 className="mb-2 text-lg font-bold">{bn.home.videos}</h2>
      <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4">
        {vids.slice(0, 5).map((v) => (
          <LiteVideo key={v.id} url={v.url} title={v.titleBn} thumbnail={v.thumbnailUrl} compact />
        ))}
      </div>
    </section>
  );
}

async function Results() {
  const res = await getRecentResults();
  if (!res.length) return null;
  return (
    <section>
      <h2 className="mb-2 text-lg font-bold">{bn.home.results}</h2>
      <div className="space-y-3">
        {res.map((m) => (
          <Link key={m.id} href={`/match/${m.slug}`} className="card block p-3">
            <p className="mb-2 text-xs text-muted">{m.competition.nameBn}</p>
            <MatchHeader m={m} />
          </Link>
        ))}
      </div>
      <p className="mt-2 text-center text-xs text-muted">{toBn(res.length)}টা সাম্প্রতিক ম্যাচ</p>
    </section>
  );
}
