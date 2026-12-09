export const metadata = { title: "খেলার নিয়ম ও শর্ত" };

export default function Terms() {
  return (
    <article className="card space-y-3 p-5 leading-relaxed">
      <h1 className="font-display text-[26px] font-extrabold leading-tight">খেলার নিয়ম ও শর্ত</h1>
      <p><b>এটা জুয়া নয়।</b> MatchMind Predictor সম্পূর্ণ ফ্রি, স্কিল-ভিত্তিক খেলা। কোনো এন্ট্রি ফি, কয়েন বা টাকা দিয়ে প্রেডিকশন নেই, কখনো থাকবে না।</p>
      <h2 className="pt-2 font-display text-lg font-bold text-accent">প্রেডিকশন</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>প্রতি ম্যাচে একজন মানুষ (একটা অ্যাকাউন্ট বা একটা ফোন নম্বর) একটাই প্রেডিকশন দিতে পারবে। সাবমিট করলে আর বদলানো যাবে না।</li>
        <li>শুধু ৯০ মিনিট আর ইনজুরি টাইমের স্কোর গোনা হবে। এক্সট্রা টাইম আর পেনাল্টি গণনায় আসবে না।</li>
        <li>কিকঅফের সময়ে প্রেডিকশন বন্ধ হয়ে যায় (সার্ভারের সময় অনুযায়ী)।</li>
      </ul>
      <h2 className="pt-2 font-display text-lg font-bold text-accent">পয়েন্ট</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>হুবহু স্কোর: ৫ পয়েন্ট</li>
        <li>বিজয়ী (বা ড্র) আর গোলের ব্যবধান মিলেছে: ৩ পয়েন্ট</li>
        <li>শুধু ফলাফল (জয়/ড্র/হার) মিলেছে: ২ পয়েন্ট</li>
        <li>ভুল: ০ পয়েন্ট</li>
      </ul>
      <p>লিডারবোর্ডে টাই হলে: বেশি হুবহু স্কোর, তারপর বেশি ম্যাচে প্রেডিকশন, তারপর আগে সাইন আপ।</p>
      <h2 className="pt-2 font-display text-lg font-bold text-accent">পুরস্কার</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>পুরস্কার দেয় শুধু স্পনসর বা MatchMind। এক মানুষ এক অ্যাকাউন্ট।</li>
        <li>পুরস্কার দেওয়ার আগে বিজয়ীর নম্বরে কল করে যাচাই করা হবে। ভুয়া বা অন্যের নম্বরে পুরস্কার নেই।</li>
        <li>একাধিক অ্যাকাউন্ট বা প্রতারণা ধরা পড়লে অ্যাকাউন্ট বাতিল হবে।</li>
      </ul>
    </article>
  );
}
