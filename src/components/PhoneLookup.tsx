"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { lookupByPhone } from "@/app/actions/predictions";
import { bn } from "@/lib/bn";
import { toBn } from "@/lib/format";

type Row = { home_score: number; away_score: number; points: number | null; slug: string; home_en: string; away_en: string };

export function PhoneLookup() {
  const [phone, setPhone] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <section className="card p-4">
      <h2 className="mb-3 font-display text-lg font-bold">{bn.me.lookup}</h2>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await lookupByPhone(phone);
            if (r.ok) {
              setRows(r.rows);
              setErr(null);
            } else setErr(r.error);
          });
        }}
      >
        <input className="input" inputMode="tel" placeholder="01XXXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <button className="btn btn-ghost" disabled={pending}>{bn.me.lookupBtn}</button>
      </form>
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
      {rows && (
        <ul className="mt-3 divide-y divide-line text-sm">
          {rows.length === 0 && <li className="py-2 text-muted">কোনো প্রেডিকশন পাওয়া যায়নি</li>}
          {rows.map((r) => (
            <li key={r.slug} className="flex justify-between py-2">
              <Link href={`/match/${r.slug}`}>{r.home_en} {toBn(r.home_score)}-{toBn(r.away_score)} {r.away_en}</Link>
              <span className="text-accent">{r.points === null ? "…" : `${toBn(r.points)} পয়েন্ট`}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
