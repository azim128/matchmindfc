import Link from "next/link";

export const metadata = { title: "পাওয়া যায়নি" };

export default function NotFound() {
  return (
    <div className="ticket px-5 py-10 text-center">
      <p className="font-display text-6xl font-extrabold text-accent">৪০৪</p>
      <h1 className="mt-2 font-display text-2xl font-bold">এই পেজটা পাওয়া যায়নি</h1>
      <p className="mt-2 text-sm text-muted">লিংকটা ভুল, অথবা ম্যাচ বা প্রেডিকশনটা মুছে ফেলা হয়েছে।</p>
      <Link href="/" className="btn btn-primary mt-6 w-full">সামনের ম্যাচে প্রেডিক্ট করো</Link>
    </div>
  );
}
