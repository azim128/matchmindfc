/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { bn } from "@/lib/bn";
import { toBn } from "@/lib/format";
import { getRoundBySlug } from "@/lib/rounds";
import { getSponsorForSlot, getUserById, getUserPredictionsForMatches } from "@/lib/queries";
import { getCurrentUser } from "@/lib/session";
import { siteUrl } from "@/lib/site";
import { ShareButtons } from "@/components/ShareButtons";
import { SponsorSlot } from "@/components/SponsorSlot";
import { FollowCta } from "@/components/FollowCta";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string; userId: string }>; searchParams: Promise<{ new?: string }> };

async function load(slug: string, userId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return null;
  const [round, owner] = await Promise.all([getRoundBySlug(slug), getUserById(userId)]);
  if (!round || !owner) return null;
  const preds = await getUserPredictionsForMatches(userId, round.matches.map((m) => m.id));
  if (!preds.size) return null;
  return { round, owner, preds };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, userId } = await params;
  const d = await load(slug, userId);
  if (!d) return {};
  const version = d.round.matches.reduce((s, m) => s + m.resultVersion, 0);
  const title = `${d.owner.name}-এর ${d.round.titleBn} প্রেডিকশন`;
  const image = `/r/${slug}/s/${userId}/card?v=${version}-${d.preds.size}j3`;
  const url = `/r/${slug}/s/${userId}`;
  return {
    title,
    description: "তুমি কী মনে করো? প্রেডিক্ট করো MatchMind-এ, ফ্রি!",
    alternates: { canonical: url },
    openGraph: { title, url, images: [{ url: image, width: 1200, height: 630, type: "image/jpeg", alt: title }], type: "article" },
    twitter: { card: "summary_large_image", title, images: [image] },
  };
}

export default async function RoundShare({ params, searchParams }: Props) {
  const { slug, userId } = await params;
  const isNew = (await searchParams).new === "1";
  const d = await load(slug, userId);
  if (!d) notFound();
  const { round, owner, preds } = d;
  const viewer = await getCurrentUser();
  const mine = viewer?.id === owner.id;
  const version = round.matches.reduce((s, m) => s + m.resultVersion, 0);
  const mine_rows = round.matches.filter((m) => preds.has(m.id));
  const lines = mine_rows.map((m) => `${m.home.shortName} ${toBn(preds.get(m.id)!.homeScore)}-${toBn(preds.get(m.id)!.awayScore)} ${m.away.shortName}`);
  const text = `${round.titleBn}-এ আমার প্রেডিকশন: ${lines.join(", ")} 🔥 তুমি কী মনে করো? প্রেডিক্ট করো MatchMind-এ 👉`;
  const url = `${siteUrl()}/r/${slug}/s/${userId}`;
  const postSponsor = mine ? await getSponsorForSlot("post_predict").catch(() => null) : null;

  return (
    <div className="space-y-6">
      {mine && isNew && (
        <div className="text-center">
          <p className="stamp-in mx-auto w-fit rounded-lg border-2 border-win px-4 py-1 font-display text-xl font-bold text-win">{bn.predict.success}</p>
        </div>
      )}
      <article className="ticket overflow-hidden">
        <img src={`/r/${slug}/s/${userId}/card?v=${version}-${preds.size}j3`} alt={text} width={1200} height={630} className="h-auto w-full rounded-t-[17px]" />
        <div className="ticket-tear" aria-hidden="true" />
        <div className="ticket-stub px-4 py-4">
          <p className="text-sm text-muted">{round.titleBn}</p>
          <p className="mt-1 font-display text-xl font-bold leading-snug">
            <Link href={`/u/${owner.username}`} className="text-accent">{owner.name}</Link>-এর {toBn(mine_rows.length)}টা প্রেডিকশন
          </p>
        </div>
      </article>

      {mine ? (
        <section className="space-y-3">
          <h1 className="font-display text-2xl font-bold">{bn.share.title}</h1>
          <ShareButtons cardBase={`/r/${slug}/s/${userId}/card`} url={url} text={text} refUserId={viewer?.id} />
        </section>
      ) : (
        <Link href={`/r/${slug}`} className="btn btn-primary w-full font-display text-xl">{bn.share.youToo}</Link>
      )}
      {mine && <SponsorSlot sponsor={postSponsor} variant="post_predict" />}
      {mine && <FollowCta />}
      {mine && <Link href={`/r/${slug}`} className="btn btn-ghost w-full">ব্যাচে ফিরে যাও</Link>}
    </div>
  );
}
