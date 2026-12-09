"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { sendContact } from "@/app/actions/contact";
import type { ContactState } from "@/lib/contact";

type Kinds = Record<string, string>;

export function ContactForm({ kinds, initialKind, defaultName, defaultContact }: { kinds: Kinds; initialKind: string; defaultName?: string; defaultContact?: string }) {
  const [state, act, pending] = useActionState<ContactState, FormData>(sendContact, null);
  const [kind, setKind] = useState(initialKind);
  const [len, setLen] = useState(0);

  if (state?.ok) {
    return (
      <div className="ticket px-5 py-10 text-center">
        <CheckCircle2 className="mx-auto text-win" size={48} />
        <h2 className="mt-3 font-display text-2xl font-bold">বার্তা পৌঁছে গেছে</h2>
        <p className="mt-2 text-sm text-muted">
          {kind === "brand" ? "পার্টনারশিপ নিয়ে আমরা ১-২ দিনের মধ্যে তোমার সাথে যোগাযোগ করব।" : "ধন্যবাদ! দরকার হলে আমরা তোমার নম্বর বা ইমেইলে উত্তর দেব।"}
        </p>
        <Link href="/" className="btn btn-primary mt-6 w-full">হোমে ফিরে যাও</Link>
      </div>
    );
  }

  return (
    <form
      // Not action={act}: React resets an action form after every submit, which would wipe the text on an error.
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => act(fd));
      }}
      className="ticket space-y-4 px-5 pb-6 pt-5"
    >
      <fieldset>
        <legend className="label">কী নিয়ে লিখছো?</legend>
        <div className="flex flex-wrap gap-2">
          {Object.entries(kinds).map(([k, label]) => (
            <label key={k} className={`rounded-full border px-3.5 py-2 text-sm ${kind === k ? "border-accent bg-accent font-semibold text-bg" : "border-line bg-surface-2 text-muted"}`}>
              <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="c-name">তোমার নাম</label>
          <input id="c-name" name="name" className="input" defaultValue={defaultName} autoComplete="name" required minLength={2} maxLength={60} />
        </div>
        <div>
          <label className="label" htmlFor="c-contact">মোবাইল নম্বর বা ইমেইল</label>
          <input id="c-contact" name="contact" className="input" defaultValue={defaultContact} placeholder="01XXXXXXXXX বা you@example.com" required maxLength={120} />
        </div>
      </div>

      {kind === "brand" && (
        <div>
          <label className="label" htmlFor="c-company">ব্র্যান্ড বা প্রতিষ্ঠানের নাম</label>
          <input id="c-company" name="company" className="input" maxLength={80} />
        </div>
      )}

      <div>
        <label className="label" htmlFor="c-message">
          {kind === "brand" ? "কী ধরনের পার্টনারশিপ চাও? (ম্যাচ স্পনসর, পুরস্কার, বাজেট ইত্যাদি)" : kind === "problem" ? "কী সমস্যা হচ্ছে? কোন পেজে, কী চাপলে?" : "তোমার বার্তা"}
        </label>
        <textarea id="c-message" name="message" className="input min-h-36 py-3" required minLength={10} maxLength={2000} onChange={(e) => setLen(e.target.value.length)} />
        <p className="mt-1 text-right text-xs text-muted">{len}/2000</p>
      </div>

      {/* Honeypot for bots, hidden from people and screen readers. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

      {state?.error && <p className="text-sm text-danger" role="alert">{state.error}</p>}
      <button className="btn btn-primary w-full font-display text-lg" disabled={pending}>{pending ? "পাঠানো হচ্ছে..." : "বার্তা পাঠাও"}</button>
      <p className="text-center text-xs text-muted">তোমার নম্বর বা ইমেইল শুধু উত্তর দেওয়ার জন্য, কোথাও দেখানো হবে না।</p>
    </form>
  );
}
