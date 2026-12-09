import { SOCIAL } from "@/lib/bn";
export const metadata = { title: "প্রাইভেসি" };

export default function Privacy() {
  return (
    <article className="card space-y-3 p-5 leading-relaxed">
      <h1 className="font-display text-[26px] font-extrabold leading-tight">প্রাইভেসি নীতি</h1>
      <h2 className="pt-2 font-display text-lg font-bold text-accent">কী ডাটা রাখি</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>নাম, আর মোবাইল নম্বর বা ইমেইল (যেটা তুমি দাও)।</li>
        <li>তোমার প্রেডিকশন আর পয়েন্ট।</li>
        <li>শেয়ার আর স্পনসর ক্লিকের মতো সাধারণ ব্যবহারের হিসাব (কোন প্ল্যাটফর্মে কত শেয়ার)।</li>
      </ul>
      <h2 className="pt-2 font-display text-lg font-bold text-accent">মোবাইল নম্বর কেন</h2>
      <p>নম্বর রাখা হয় শুধু পুরস্কারের জন্য যোগাযোগ করতে আর এক মানুষ এক প্লেয়ার নিশ্চিত করতে। নম্বর বা ইমেইল কখনো লিডারবোর্ড, প্রোফাইল বা শেয়ার কার্ডে দেখানো হয় না, আর কারো সাথে শেয়ার বা বিক্রি করা হয় না। পাবলিক জায়গায় শুধু তোমার নাম দেখায়।</p>
      <h2 className="pt-2 font-display text-lg font-bold text-accent">কুকি</h2>
      <p>লগইন রাখতে আর এই ফোনে তোমাকে মনে রাখতে (যাতে বারবার নাম-নম্বর লিখতে না হয়) কুকি ব্যবহার হয়।</p>
      <h2 className="pt-2 font-display text-lg font-bold text-accent">অ্যাকাউন্ট মুছতে চাইলে</h2>
      <p>
        <a className="text-primary underline" href={SOCIAL.facebook} target="_blank" rel="noopener">MatchMind FC-এর ফেসবুক পেজে</a> মেসেজ দাও তোমার নাম আর নম্বর/ইমেইল দিয়ে। আমরা তোমার সব ডাটা মুছে দেব।
      </p>
    </article>
  );
}
