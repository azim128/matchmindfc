"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { useClientValue } from "./useClient";
import { authClient } from "@/lib/auth/client";
import { linkAccount, preLoginCheck, preSignupCheck } from "@/app/actions/account";
import { bn } from "@/lib/bn";

function safeNext(v: string | null) {
  return v && v.startsWith("/") && !v.startsWith("//") ? v : "/me";
}

function errorText(code: string | undefined, message: string | undefined, mode: "login" | "signup") {
  const c = (code ?? "").toUpperCase();
  if (c.includes("INVALID_EMAIL_OR_PASSWORD") || c.includes("INVALID_PASSWORD") || c.includes("USER_NOT_FOUND")) return bn.auth.wrong;
  if (c.includes("USER_ALREADY_EXISTS") || c.includes("ALREADY")) return bn.auth.exists;
  if (c.includes("PASSWORD_TOO_SHORT")) return bn.auth.weak;
  if (c.includes("INVALID_EMAIL")) return "ইমেইল ঠিক নেই";
  return mode === "login" ? bn.auth.wrong : message ?? bn.predict.error;
}

export function AuthForm({ mode, googleEnabled }: { mode: "login" | "signup"; googleEnabled: boolean }) {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const inApp = useClientValue(() => /FBAN|FBAV|FB_IAB|Instagram/i.test(navigator.userAgent), false);

  const onSubmit = (form: FormData) => {
    setErr(null);
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();
    const phone = String(form.get("phone") ?? "").trim();
    if (password.length < 6) return setErr(bn.auth.weak);
    start(async () => {
      if (mode === "signup") {
        if (name.length < 2) return setErr(bn.predict.badName);
        const pre = await preSignupCheck(email, phone || undefined);
        if (!pre.ok) return setErr(pre.error ?? bn.predict.error);
        const { error } = await authClient.signUp.email({ email, password, name });
        if (error) return setErr(errorText(error.code, error.message, mode));
      } else {
        const pre = await preLoginCheck(email);
        if (!pre.ok) return setErr(pre.error ?? bn.predict.error);
        const { error } = await authClient.signIn.email({ email, password });
        if (error) return setErr(errorText(error.code, error.message, mode));
      }
      const linked = await linkAccount({ phone: phone || undefined });
      if (!linked.ok) return setErr(linked.error);
      router.replace(next);
      router.refresh();
    });
  };

  const google = async () => {
    await authClient.signIn.social({ provider: "google", callbackURL: `/auth/callback?next=${encodeURIComponent(next)}` });
  };

  return (
    <div className="ticket px-5 pb-6 pt-5">
      <h1 className="font-display text-[28px] font-extrabold leading-none">{mode === "login" ? "আবার স্বাগতম" : "অ্যাকাউন্ট খোলো"}</h1>
      <p className="mb-5 mt-2 text-sm text-muted">{mode === "login" ? "লগইন করলে যেকোনো ফোন থেকে তোমার প্রেডিকশন আর পয়েন্ট দেখতে পাবে।" : "এক মিনিট লাগবে। আগে নম্বর দিয়ে খেলে থাকলে নম্বরটা দাও, পুরনো পয়েন্ট সাথে চলে আসবে।"}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(new FormData(e.currentTarget));
        }}
        className="space-y-3"
      >
        {mode === "signup" && (
          <div>
            <label className="label" htmlFor="name">{bn.auth.name}</label>
            <input id="name" name="name" className="input" autoComplete="name" required maxLength={40} />
          </div>
        )}
        <div>
          <label className="label" htmlFor="email">{bn.auth.email}</label>
          <input id="email" name="email" type="email" className="input" autoComplete="email" required />
        </div>
        <div>
          <label className="label" htmlFor="password">{bn.auth.password}</label>
          <input id="password" name="password" type="password" className="input" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={6} required />
        </div>
        {mode === "signup" && (
          <div>
            <label className="label" htmlFor="phone">{bn.auth.phoneOptional}</label>
            <input id="phone" name="phone" className="input" inputMode="tel" placeholder="01XXXXXXXXX" />
          </div>
        )}
        {err && <p className="text-sm text-danger" role="alert">{err}</p>}
        <button className="btn btn-primary w-full font-display text-lg" disabled={pending}>{pending ? "একটু দাঁড়াও..." : mode === "login" ? bn.auth.login : bn.auth.signup}</button>
      </form>

      {googleEnabled && (
        <div className="mt-4">
          {inApp ? (
            <div className="rounded-xl bg-surface-2 p-3 text-center text-sm">
              <p className="mb-2">{bn.auth.openInChrome}</p>
              <button
                className="btn btn-ghost w-full"
                onClick={async () => {
                  await navigator.clipboard.writeText(window.location.href);
                  setCopied(true);
                }}
              >
                {copied ? bn.share.copied : bn.share.copy}
              </button>
            </div>
          ) : (
            <button onClick={google} className="btn btn-ghost w-full">{bn.auth.google}</button>
          )}
        </div>
      )}

      <div className="mt-4 space-y-1 text-center text-sm text-muted">
        {mode === "login" ? (
          <>
            <Link href={`/signup?next=${encodeURIComponent(next)}`} className="block underline">{bn.auth.noAccount}</Link>
            <Link href="/forgot-password" className="block underline">{bn.auth.forgot}</Link>
          </>
        ) : (
          <Link href={`/login?next=${encodeURIComponent(next)}`} className="block underline">{bn.auth.haveAccount}</Link>
        )}
      </div>
    </div>
  );
}
