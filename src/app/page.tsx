import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, Play } from "lucide-react";
import { bn, SOCIAL } from "@/lib/bn";
import { toBn } from "@/lib/format";
import {
  getCompetitions,
  getFeaturedVideos,
  getLeaderboard,
  getMatchSponsor,
  getRecentResults,
  getSponsorForSlot,
  getUpcomingMatches,
  getUserPredictionsForMatches,
} from "@/lib/queries";
import { getCurrentUser } from "@/lib/session";
import { getActiveRounds } from "@/lib/rounds";
import { RoundBlock } from "@/components/RoundBlock";
import { MatchCard, MatchCardSkeleton } from "@/components/MatchCard";
import { SponsorSlot } from "@/components/SponsorSlot";
import { LiteVideo } from "@/components/LiteVideo";
import { TeamBadge } from "@/components/TeamBadge";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ league?: string }> }) {
  const { league } = await searchParams;
  return (
    <div className="space-y-7">
      <Suspense fallback={<div className="skeleton h-14" />}>
        <HeaderSponsor />
      </Suspense>
      <Suspense fallback={<div className="space-y-4"><div className="skeleton h-8 w-48" /><MatchCardSkeleton /></div>}>
        <Matches league={league} />
      </Suspense>
      <ChannelBlock />
      <Suspense fallback={null}>
        <TopPlayers />
      </Suspense>
      <Suspense fallback={null}>
        <Results />
      </Suspense>
    </div>
  );
}

async function HeaderSponsor() {
  const s = await getSponsorForSlot("header").catch(() => null);
  if (!s) return null;
  return <SponsorSlot sponsor={s} variant="header" />;
}

function SectionTitle({ children, href, more }: { children: React.ReactNode; href?: string; more?: string }) {
  return (
    <div className="mb-3 flex items-end justify-between">
      <h2 className="font-display text-[22px] font-bold leading-none">{children}</h2>
      {href && (
        <Link href={href} className="flex items-center text-sm font-semibold text-muted hover:text-chalk">
          {more} <ChevronRight size={16} />
        </Link>
      )}
    </div>
  );
}

async function Matches({ league }: { league?: string }) {
  const [allMatches, allRounds, user, comps] = await Promise.all([getUpcomingMatches(), getActiveRounds(), getCurrentUser(), getCompetitions()]);
  const inLeague = (slug?: string | null) => !league || slug === league;
  const rounds = allRounds.filter((r) => !league || r.competition?.slug === league || r.matches.some((m) => m.competition.slug === league));
  const singles = allMatches.filter((m) => !m.roundId && inLeague(m.competition.slug));
  const preds = user && singles.length ? await getUserPredictionsForMatches(user.id, singles.map((m) => m.id)) : new Map();
  const sponsors = await Promise.all(singles.map((m) => getMatchSponsor(m.id, m.sponsorId).catch(() => null)));
  const player = user ? { name: user.name, via: user.via } : null;
  const toPred = (id: string) => {
    const p = preds.get(id);
    return p ? { id: p.id, homeScore: p.homeScore, awayScore: p.awayScore, points: p.points } : null;
  };

  // The top ticket: a featured batch, else a featured or next single match.
  const heroRound = !league ? rounds.find((r) => r.isFeatured) ?? null : null;
  const heroMatch = !heroRound && !league ? singles[0] ?? null : null;
  const otherRounds = rounds.filter((r) => r !== heroRound);
  const otherSingles = singles.filter((m) => m !== heroMatch);
  const nothing = !heroRound && !heroMatch && !otherRounds.length && !otherSingles.length;

  const chip = (href: string, label: string, on: boolean) => (
    <Link
      key={href}
      href={href}
      scroll={false}
      aria-current={on ? "true" : undefined}
      className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold ${on ? "border-accent bg-accent text-bg" : "border-line bg-surface text-muted"}`}
    >
      {label}
    </Link>
  );

  return (
    <>
      <section>
        <p className="mb-1 text-sm text-muted">{user ? `স্বাগতম, ${user.name}` : "স্কোর মিলিয়ে পয়েন্ট জেতো, একদম ফ্রি"}</p>
        <h1 className="mb-4 font-display text-[30px] font-extrabold leading-[1.05]">
          {heroRound ? "এই সপ্তাহের বড় ব্যাচ" : heroMatch ? "আজকের বড় ম্যাচ" : league ? "লিগের ম্যাচ" : "শিগগিরই নতুন ম্যাচ"}
        </h1>
        <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4">
          {chip("/", bn.home.all, !league)}
          {comps.map((c) => chip(`/?league=${c.slug}`, c.nameBn, league === c.slug))}
        </div>
        {heroRound && <RoundBlock round={heroRound} user={user} featured />}
        {heroMatch && <MatchCard m={heroMatch} featured player={player} sponsor={sponsors[singles.indexOf(heroMatch)]} prediction={toPred(heroMatch.id)} />}
        {nothing && (
          <div className="ticket px-5 py-8 text-center">
            <p className="text-muted">{league ? "এই লিগে এখন কোনো ম্যাচ নেই" : bn.home.noMatches}</p>
          </div>
        )}
      </section>

      {otherRounds.length > 0 && (
        <section>
          <SectionTitle>{heroRound ? "আরও ব্যাচ" : "প্রেডিকশন ব্যাচ"}</SectionTitle>
          <div className="space-y-5">
            {otherRounds.map((r) => (
              <RoundBlock key={r.id} round={r} user={user} />
            ))}
          </div>
        </section>
      )}

      {otherSingles.length > 0 && (
        <section>
          <SectionTitle>{otherRounds.length || heroRound ? "আরও ম্যাচ" : "সামনের ম্যাচ"}</SectionTitle>
          <div className="space-y-5">
            {otherSingles.map((m) => (
              <MatchCard key={m.id} m={m} player={player} sponsor={sponsors[singles.indexOf(m)]} prediction={toPred(m.id)} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

async function ChannelBlock() {
  const vids = await getFeaturedVideos().catch(() => []);
  return (
    <section>
      <SectionTitle>{bn.home.videos}</SectionTitle>
      {vids.length > 0 && (
        <div className="no-scrollbar -mx-4 mb-3 flex gap-3 overflow-x-auto px-4">
          {vids.slice(0, 5).map((v) => (
            <LiteVideo key={v.id} url={v.url} title={v.titleBn} thumbnail={v.thumbnailUrl} compact />
          ))}
        </div>
      )}
      <a
        href={SOCIAL.youtube}
        target="_blank"
        rel="noopener"
        className="flex items-center gap-4 rounded-2xl border border-line bg-gradient-to-r from-[#3a0d10] to-surface p-4"
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-white">
          <Play size={22} fill="currentColor" className="ml-0.5" />
        </span>
        <span className="flex-1">
          <span className="block font-display text-lg font-bold leading-tight">MatchMind FC</span>
          <span className="text-sm text-muted">ম্যাচ অ্যানালাইসিস, ট্যাকটিক্স আর ফুটবলের গল্প বাংলায়</span>
        </span>
        <span className="rounded-full bg-chalk px-3 py-1.5 text-sm font-bold text-bg">সাবস্ক্রাইব</span>
      </a>
    </section>
  );
}

async function TopPlayers() {
  const rows = (await getLeaderboard("week").catch(() => [])).slice(0, 3);
  if (!rows.length) return null;
  const medal = ["bg-accent text-bg", "bg-chalk/85 text-bg", "bg-[#d9925b] text-bg"];
  return (
    <section>
      <SectionTitle href="/leaderboard" more="পুরো তালিকা">এই সপ্তাহের সেরা</SectionTitle>
      <ol className="overflow-hidden rounded-2xl border border-line bg-surface">
        {rows.map((r, i) => (
          <li key={r.userId} className="border-b border-line/60 last:border-0">
            <Link href={`/u/${r.username}`} className="flex items-center gap-3 px-4 py-3">
              <span className={`flex h-8 w-8 items-center justify-center rounded-full font-display text-lg font-extrabold ${medal[i]}`}>{toBn(i + 1)}</span>
              <span className="flex-1 truncate font-semibold">{r.name}</span>
              <span className="font-display text-xl font-extrabold text-accent">{toBn(r.points)}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

async function Results() {
  const res = await getRecentResults().catch(() => []);
  if (!res.length) return null;
  return (
    <section>
      <SectionTitle>{bn.home.results}</SectionTitle>
      <ul className="overflow-hidden rounded-2xl border border-line bg-surface">
        {res.map((m) => (
          <li key={m.id} className="border-b border-line/60 last:border-0">
            <Link href={`/match/${m.slug}`} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2.5 px-3.5 py-3 text-[15px]">
              <span className="flex min-w-0 items-center justify-end gap-2 text-right font-semibold">
                <span className="truncate">{m.home.nameEn}</span>
                <TeamBadge team={m.home} size={30} />
              </span>
              <span className="scoreboard px-2.5 py-0.5 text-xl leading-none">
                {toBn(m.homeScore)}-{toBn(m.awayScore)}
              </span>
              <span className="flex min-w-0 items-center gap-2 font-semibold">
                <TeamBadge team={m.away} size={30} />
                <span className="truncate">{m.away.nameEn}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
