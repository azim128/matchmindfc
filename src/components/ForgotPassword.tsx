"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { authClient } from "@/lib/auth/client";
import { SOCIAL } from "@/lib/bn";

/** Password reset with an emailed one-time code (Neon Auth email OTP). */
export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const fallback = (
    <p className="mt-3 text-sm text-muted">
      কোড না এলে <a className="text-primary underline" href={SOCIAL.facebook} target="_blank" rel="noopener">MatchMind পেজে মেসেজ দাও</a>।
    </p>
  );
  return (
    <div className="ticket px-5 pb-6 pt-5">
      <h1 className="mb-4 font-display text-[26px] font-extrabold leading-none">পাসওয়ার্ড ভুলে গেছো?</h1>
      {!sent ? (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const { error } = await authClient.emailOtp.sendVerificationOtp({ email: email.trim().toLowerCase(), type: "forget-password" });
              if (error) setMsg("কোড পাঠানো যায়নি। একটু পরে আবার চেষ্টা করো।");
              else setSent(true);
            });
          }}
        >
          <label className="label" htmlFor="fp-email">ইমেইল</label>
          <input id="fp-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <button className="btn btn-primary w-full" disabled={pending}>কোড পাঠাও</button>
        </form>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            start(async () => {
              const { error } = await authClient.emailOtp.resetPassword({
                email: email.trim().toLowerCase(),
                otp: String(f.get("otp")),
                password: String(f.get("password")),
              });
              setMsg(error ? "কোড বা পাসওয়ার্ড ঠিক নেই" : "পাসওয়ার্ড বদলে গেছে! এখন লগইন করো।");
            });
          }}
        >
          <p className="text-sm text-muted">{email}-এ একটা কোড পাঠানো হয়েছে।</p>
          <input name="otp" className="input" inputMode="numeric" placeholder="কোড" required />
          <input name="password" className="input" type="password" minLength={6} placeholder="নতুন পাসওয়ার্ড (অন্তত ৬ অক্ষর)" required />
          <button className="btn btn-primary w-full" disabled={pending}>পাসওয়ার্ড বদলাও</button>
        </form>
      )}
      {msg && <p className="mt-3 text-sm">{msg}</p>}
      {fallback}
      <Link href="/login" className="mt-3 block text-center text-sm text-muted underline">লগইনে ফিরে যাও</Link>
    </div>
  );
}
