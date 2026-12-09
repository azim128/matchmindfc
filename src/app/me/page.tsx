import Link from "next/link";
import { bn } from "@/lib/bn";
import { toBn } from "@/lib/format";
import { getUserPredictionsList, getUserRank } from "@/lib/queries";
import { getCurrentUser } from "@/lib/session";
import { PredictionList } from "@/components/PredictionList";
import { PhoneLookup } from "@/components/PhoneLookup";

export const metadata = { title: "আমার প্রেডিকশন" };
export const dynamic = "force-dynamic";

export default async function Me() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="space-y-4">
        <h1 className="font-display text-[30px] font-extrabold leading-none">{bn.me.title}</h1>
        <div className="rounded-2xl border border-dashed border-line px-5 py-10 text-center">
          <p className="mb-4 text-muted">{bn.me.empty}</p>
          <Link href="/" className="btn btn-primary">{bn.predict.cta}</Link>
        </div>
        <PhoneLookup />
        <p className="text-center text-sm"><Link href="/login?next=/me" className="text-muted underline">{bn.predict.haveAccount}</Link></p>
      </div>
    );
  }
  const [items, rank] = await Promise.all([getUserPredictionsList(user.id), getUserRank(user.id)]);
  return (
    <div className="space-y-4">
      <h1 className="font-display text-[30px] font-extrabold leading-none">{bn.me.title}</h1>
      <div className="grid grid-cols-3 divide-x divide-line overflow-hidden rounded-2xl border border-line bg-surface text-center">
        <div className="px-2 py-3"><p className="font-display text-3xl font-extrabold text-accent">{toBn(rank?.points ?? 0)}</p><p className="text-xs text-muted">{bn.me.total}</p></div>
        <div className="px-2 py-3"><p className="font-display text-3xl font-extrabold">{rank ? toBn(rank.rank) : "–"}</p><p className="text-xs text-muted">{bn.me.rank}</p></div>
        <div className="px-2 py-3"><p className="font-display text-3xl font-extrabold">{toBn(items.length)}</p><p className="text-xs text-muted">প্রেডিকশন</p></div>
      </div>
      {items.length ? <PredictionList items={items} showShare /> : (
        <div className="rounded-2xl border border-dashed border-line px-5 py-10 text-center"><p className="mb-4 text-muted">{bn.me.empty}</p><Link href="/" className="btn btn-primary">{bn.predict.cta}</Link></div>
      )}
      {user.via === "guest" && (
        <p className="card p-4 text-sm text-muted">
          এই ফোনে তুমি <b className="text-text">{user.name}</b> হিসেবে খেলছো। অন্য ডিভাইসেও খেলতে চাইলে{" "}
          <Link href="/signup" className="text-primary underline">অ্যাকাউন্ট খোলো</Link> একই নম্বর দিয়ে, সব পয়েন্ট সাথে যাবে।
        </p>
      )}
    </div>
  );
}
