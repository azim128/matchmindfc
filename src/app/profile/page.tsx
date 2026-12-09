import Link from "next/link";
import { bn } from "@/lib/bn";
import { getCurrentUser } from "@/lib/session";
import { LogoutButton } from "@/components/LogoutButton";
import { ProfileForm } from "@/components/ProfileForm";

export const metadata = { title: "প্রোফাইল" };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const u = await getCurrentUser();
  if (!u) {
    return (
      <div className="ticket space-y-3 px-5 py-8 text-center">
        <h1 className="font-display text-[26px] font-extrabold leading-none">তোমার প্রোফাইল</h1>
        <p className="text-muted">অ্যাকাউন্ট খুললে যেকোনো ফোন থেকে খেলতে পারবে, পয়েন্ট থাকবে এক জায়গায়।</p>
        <Link href="/signup?next=/profile" className="btn btn-primary w-full">{bn.auth.signup}</Link>
        <Link href="/login?next=/profile" className="btn btn-ghost w-full">{bn.auth.login}</Link>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-accent font-display text-3xl font-extrabold text-bg">{u.name.slice(0, 1)}</span>
        <div>
          <h1 className="font-display text-[26px] font-extrabold leading-none">{u.name}</h1>
          <p className="mt-1 text-sm text-muted">@{u.username}{u.role === "admin" ? ", অ্যাডমিন" : ""}</p>
        </div>
      </div>
      <Link href={`/u/${u.username}`} className="btn btn-ghost w-full">আমার পাবলিক প্রোফাইল দেখো</Link>
      {u.via === "account" ? (
        <>
          <ProfileForm name={u.name} username={u.username} />
          {u.role === "admin" && <Link href="/admin" className="btn btn-primary w-full">অ্যাডমিন প্যানেল</Link>}
          <LogoutButton />
        </>
      ) : (
        <div className="card space-y-3 p-4 text-sm">
          <p>তুমি এই ফোনে গেস্ট হিসেবে খেলছো। একই নম্বর দিয়ে অ্যাকাউন্ট খুললে আগের সব প্রেডিকশন আর পয়েন্ট সেখানে চলে যাবে।</p>
          <Link href="/signup?next=/profile" className="btn btn-primary w-full">{bn.auth.signup}</Link>
        </div>
      )}
    </div>
  );
}
