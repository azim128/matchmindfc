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
      <div className="card space-y-3 p-6 text-center">
        <p className="text-muted">অ্যাকাউন্ট খুললে যেকোনো ফোন থেকে খেলতে পারবে, পয়েন্ট থাকবে এক জায়গায়।</p>
        <Link href="/signup?next=/profile" className="btn btn-primary w-full">{bn.auth.signup}</Link>
        <Link href="/login?next=/profile" className="btn btn-ghost w-full">{bn.auth.login}</Link>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">{u.name}</h1>
      <Link href={`/u/${u.username}`} className="btn btn-ghost w-full">আমার পাবলিক প্রোফাইল (@{u.username})</Link>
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
