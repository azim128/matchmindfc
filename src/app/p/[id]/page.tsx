/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { bn } from "@/lib/bn";
import { bnKickoff, toBn } from "@/lib/format";
import { getSharedPrediction, getSponsorForSlot } from "@/lib/queries";
import { getCurrentUser } from "@/lib/session";
import { siteUrl } from "@/lib/site";
import { ShareButtons } from "@/components/ShareButtons";
import { SponsorSlot } from "@/components/SponsorSlot";
import { FollowCta } from "@/components/FollowCta";
import { LiteVideo } from "@/components/LiteVideo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const p = await getSharedPrediction(id);
  if (!p) return {};
  const title = `${p.user.name}-এর প্রেডিকশন: ${p.match.home.nameEn} ${toBn(p.homeScore)}-${toBn(p.awayScore)} ${p.match.away.nameEn}`;
  const image = `/p/${id}/og?v=${p.match.resultVersion}j2`;
  const url = `/p/${id}`; // canonical: shares carry ?ref=…, crawlers should treat them as one page
  return {
    title,
    description: "তুমি কী মনে করো? প্রেডিক্ট করো MatchMind-এ, ফ্রি!",
    alternates: { canonical: url },
    openGraph: { title, url, images: [{ url: image, width: 1200, height: 630, type: "image/jpeg", alt: title }], type: "article" },
    twitter: { card: "summary_large_image", title, images: [image] },
  };
}

export default async function SharedPrediction({ params, searchParams }: Props) {
  const { id } = await params;
  const isNew = (await searchParams).new === "1";
  const p = await getSharedPrediction(id);
  if (!p) notFound();
  const viewer = await getCurrentUser();
  const mine = viewer?.id === p.user.id;
  const m = p.match;
  const url = `${siteUrl()}/p/${id}`;
  const text = bn.share.text(m.home.nameEn, toBn(p.homeScore), toBn(p.awayScore), m.away.nameEn);
  const postSponsor = mine ? await getSponsorForSlot("post_predict", m.id).catch(() => null) : null;

  return (
    <div className="space-y-6">
      {mine && isNew && (
        <div className="text-center">
          <p className="stamp-in mx-auto w-fit rounded-lg border-2 border-win px-4 py-1 font-display text-xl font-bold text-win">
            {bn.predict.success}
          </p>
        </div>
      )}

      <article className="ticket overflow-hidden">
        <img src={`/p/${id}/og?v=${m.resultVersion}j2`} alt={text} width={1200} height={630} className="h-auto w-full rounded-t-[17px]" />
        <div className="ticket-tear" aria-hidden="true" />
        <div className="ticket-stub px-4 py-4">
          <p className="text-sm text-muted">
            {m.competition.nameBn}, {bnKickoff(m.kickoffAt)}
          </p>
          <p className="mt-1 font-display text-xl font-bold leading-snug">
            <Link href={`/u/${p.user.username}`} className="text-accent">{p.user.name}</Link> বলছে{" "}
            {m.home.nameEn} {toBn(p.homeScore)}-{toBn(p.awayScore)} {m.away.nameEn}
          </p>
          {m.status === "finished" && m.homeScore !== null && (
            <p className="mt-2 flex items-center gap-2">
              <span className="text-muted">আসল ফল</span>
              <span className="scoreboard px-2 py-0.5 text-lg leading-none">{toBn(m.homeScore)}-{toBn(m.awayScore)}</span>
              <span className={`font-display text-lg font-bold ${p.points ? "text-accent" : "text-danger"}`}>{toBn(p.points ?? 0)} পয়েন্ট</span>
            </p>
          )}
        </div>
      </article>

      {mine ? (
        <section className="space-y-3">
          <h1 className="font-display text-2xl font-bold">{bn.share.title}</h1>
          <ShareButtons cardBase={`/api/card/${id}`} matchId={m.id} url={url} text={text} refUserId={viewer?.id} />
        </section>
      ) : (
        <Link href={`/match/${m.slug}`} className="btn btn-primary w-full font-display text-xl">{bn.share.youToo}</Link>
      )}

      {m.videoUrl && (
        <section className="card p-4">
          <h2 className="mb-3 font-display text-lg font-bold">{bn.share.watchPreview}</h2>
          <LiteVideo url={m.videoUrl} title={`${m.home.nameEn} vs ${m.away.nameEn}`} matchId={m.id} />
        </section>
      )}
      {mine && <SponsorSlot sponsor={postSponsor} variant="post_predict" matchId={m.id} />}
      {mine && <FollowCta />}
      {mine && <Link href="/" className="btn btn-ghost w-full">আরও ম্যাচে প্রেডিক্ট করো</Link>}
    </div>
  );
}
