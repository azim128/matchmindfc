/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Trophy } from "lucide-react";
import { toBn } from "@/lib/format";
import { getWinners, winnersCaption } from "@/lib/winners";
import { ShareButtons } from "@/components/ShareButtons";
import { FollowCta } from "@/components/FollowCta";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ key: string }> };

const imgVersion = (w: NonNullable<Awaited<ReturnType<typeof getWinners>>>) =>
  `${w.complete ? "f" : "s"}${w.rows.slice(0, 3).map((r) => `${r.username}${r.points}`).join("")}`.replace(/[^a-z0-9]/gi, "").slice(0, 60);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const w = await getWinners((await params).key, 3);
  if (!w) return {};
  const title =
    w.kind === "week" ? `MatchMind সাপ্তাহিক ${w.complete ? "বিজয়ী" : "সেরা ৩"} (${w.rangeBn})` : w.kind === "round" ? `${w.titleBn}: বিজয়ী` : `MatchMind ${w.titleBn}`;
  const description = w.rows.length ? `${w.rows.slice(0, 3).map((r, i) => `${toBn(i + 1)}. ${r.name} ${toBn(r.points)} পয়েন্ট`).join(", ")}। তুমিও প্রেডিক্ট করো, ফ্রি!` : "তুমিও প্রেডিক্ট করো, ফ্রি!";
  const image = `/w/${w.key}/card?v=${imgVersion(w)}`;
  return {
    title,
    description,
    alternates: { canonical: `/w/${w.key}` },
    openGraph: { title, description, url: `/w/${w.key}`, images: [{ url: image, width: 1200, height: 630, type: "image/jpeg", alt: title }], type: "article" },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function WinnersPage({ params }: Props) {
  const w = await getWinners((await params).key, 10);
  if (!w) notFound();
  const v = imgVersion(w);
  return (
    <div className="space-y-6">
      <article className="ticket overflow-hidden">
        <img src={`/w/${w.key}/card?v=${v}`} alt={`${w.titleBn} সেরা ৩`} width={1200} height={630} className="h-auto w-full rounded-t-[17px]" />
        <div className="ticket-tear" aria-hidden="true" />
        <div className="ticket-stub px-4 py-4">
          <h1 className="flex items-center gap-2 font-display text-2xl font-bold">
            <Trophy size={22} className="text-accent" /> {w.titleBn}
          </h1>
          {w.rangeBn && <p className="text-sm text-muted">{w.rangeBn}</p>}
          {!w.complete && w.kind !== "all" && (
            <p className="mt-2 text-sm text-muted">
              এখন পর্যন্ত {toBn(w.matchesDone)}/{toBn(w.matchesTotal)}টা ম্যাচের ফল এসেছে, বাকিগুলো শেষ হলে র‍্যাংক বদলাতে পারে।
            </p>
          )}
          {w.prize && w.kind === "week" && <p className="mt-2 text-sm">প্রথম পুরস্কার: <b className="text-accent">{w.prize}</b></p>}
        </div>
      </article>

      {w.rows.length ? (
        <ol className="card divide-y divide-line/60">
          {w.rows.map((r) => (
            <li key={r.userId} className="flex items-center gap-3 p-3">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display font-bold ${r.rank === 1 ? "bg-accent text-bg" : r.rank <= 3 ? "bg-chalk/80 text-bg" : "border border-line text-muted"}`}>
                {toBn(r.rank)}
              </span>
              <Link href={`/u/${r.username}`} className="min-w-0 flex-1">
                <p className="truncate font-semibold">{r.name}</p>
                <p className="text-xs text-muted">@{r.username} · {toBn(r.exact)}টা একদম সঠিক · {toBn(r.played)}টা ম্যাচ</p>
              </Link>
              <span className="font-display text-xl font-bold text-accent">{toBn(r.points)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="card p-4 text-center text-muted">এখনো কোনো ফলাফল আসেনি, তাই বিজয়ী নেই।</p>
      )}

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">শেয়ার করো</h2>
        <ShareButtons cardBase={`/w/${w.key}/card`} url={w.url} text={winnersCaption(w, { link: false })} />
      </section>

      <Link href="/" className="btn btn-primary w-full font-display text-lg">পরের ম্যাচে প্রেডিক্ট করো</Link>
      <FollowCta />
    </div>
  );
}
