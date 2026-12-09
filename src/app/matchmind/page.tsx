import Link from "next/link";
import { bn, SOCIAL } from "@/lib/bn";
import { toBn } from "@/lib/format";
import { getFeaturedVideos } from "@/lib/queries";
import { getPublicStats } from "@/lib/stats";
import { LiteVideo } from "@/components/LiteVideo";

export const metadata = { title: "MatchMind FC", description: "বাংলা ফুটবল অ্যানালাইসিস চ্যানেল আর MatchMind Predictor। ব্র্যান্ড পার্টনারশিপের জন্য যোগাযোগ করো।" };
export const revalidate = 60;

export default async function MatchMindPage() {
  const [stats, videos] = await Promise.all([getPublicStats().catch(() => null), getFeaturedVideos().catch(() => [])]);
  const wa = SOCIAL.whatsapp ? `https://wa.me/${SOCIAL.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent("MatchMind-এ ব্র্যান্ড পার্টনারশিপ নিয়ে কথা বলতে চাই")}` : null;
  return (
    <div className="space-y-5">
      <section className="ticket pitch-lines px-5 pb-5 pt-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="MatchMind FC" width={120} height={120} className="mb-3 rounded-full" />
        <h1 className="font-display text-[32px] font-extrabold leading-none">MatchMind FC</h1>
        <p className="mt-2 text-muted">
          বাংলায় ফুটবল ম্যাচ অ্যানালাইসিস, ট্যাকটিক্যাল ব্রেকডাউন, ট্রান্সফার নিউজ আর ফুটবলের গল্প। Premier League, La Liga, Champions League, Serie A, Bundesliga সব এক জায়গায়।
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <a href={SOCIAL.youtube} target="_blank" rel="noopener" className="btn text-white" style={{ background: "#FF0000" }}>YouTube</a>
          <a href={SOCIAL.facebook} target="_blank" rel="noopener" className="btn text-white" style={{ background: "#1877F2" }}>Facebook</a>
        </div>
      </section>

      {stats && (
        <section className="grid grid-cols-2 gap-3 text-center">
          <div className="card p-4"><p className="font-display text-4xl font-extrabold text-accent">{toBn(stats.users)}</p><p className="text-sm text-muted">মোট প্লেয়ার</p></div>
          <div className="card p-4"><p className="font-display text-4xl font-extrabold text-chalk">{toBn(stats.predictions)}</p><p className="text-sm text-muted">মোট প্রেডিকশন</p></div>
          {stats.active_players_7d !== undefined && (
            <div className="card p-4"><p className="font-display text-4xl font-extrabold">{toBn(stats.active_players_7d)}</p><p className="text-sm text-muted">এই সপ্তাহে সক্রিয়</p></div>
          )}
          {stats.shares !== undefined && (
            <div className="card p-4"><p className="font-display text-4xl font-extrabold">{toBn(stats.shares)}</p><p className="text-sm text-muted">শেয়ার</p></div>
          )}
        </section>
      )}

      {videos.length > 0 && (
        <section>
          <h2 className="mb-3 font-display text-[22px] font-bold">{bn.home.videos}</h2>
          <div className="space-y-4">
            {videos.slice(0, 4).map((v) => (
              <LiteVideo key={v.id} url={v.url} title={v.titleBn} thumbnail={v.thumbnailUrl} />
            ))}
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-accent/40 bg-gradient-to-br from-[#3b330c] to-surface p-5">
        <h2 className="font-display text-[22px] font-bold">ব্র্যান্ড পার্টনারশিপ</h2>
        <p className="mt-1 text-sm text-muted">
          হাজারো বাংলাদেশি ফুটবল ফ্যানের কাছে পৌঁছাও: ম্যাচ স্পনসরশিপ, শেয়ার কার্ডে লোগো, সাপ্তাহিক পুরস্কার। প্রতিটা ক্যাম্পেইনের impression আর ক্লিকের রিপোর্ট পাবে।
        </p>
        <Link href="/contact?type=brand" className="btn btn-primary mt-4 w-full">পার্টনারশিপের জন্য বার্তা পাঠাও</Link>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {wa && <a href={wa} target="_blank" rel="noopener" className="btn text-white" style={{ background: "#25D366" }}>WhatsApp</a>}
          {SOCIAL.email && <a href={`mailto:${SOCIAL.email}?subject=MatchMind%20brand%20partnership`} className="btn btn-ghost">ইমেইল</a>}
          {!wa && !SOCIAL.email && <a href={SOCIAL.facebook} target="_blank" rel="noopener" className="btn btn-ghost col-span-2">বা Facebook পেজে মেসেজ দাও</a>}
        </div>
      </section>
    </div>
  );
}
