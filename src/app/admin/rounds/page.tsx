import Link from "next/link";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { competitions, sponsors } from "@/db/schema";
import { upsertRound } from "@/app/actions/admin";
import { Split } from "@/components/admin/AdminNav";
import { ActionForm, Field } from "@/components/admin/ActionForm";
import { bnKickoff, toBn } from "@/lib/format";
import { getAllMatchesAdmin } from "@/lib/queries";
import { getAllRoundsAdmin } from "@/lib/rounds";

export default async function AdminRounds({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const id = (await searchParams).id;
  const [list, comps, sps, allMatches] = await Promise.all([
    getAllRoundsAdmin(),
    db.select().from(competitions).orderBy(asc(competitions.nameEn)),
    db.select().from(sponsors).orderBy(asc(sponsors.name)),
    getAllMatchesAdmin(),
  ]);
  const editing = list.find((r) => r.id === id);
  // Matches you can add: not finished, or already in this batch.
  const pickable = allMatches
    .filter((m) => m.status !== "finished" || m.roundId === editing?.id)
    .sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime());
  const roundName = new Map(list.map((r) => [r.id, r.titleBn]));

  return (
    <Split
      form={
        <>
      <h1 className="font-display text-2xl font-bold">{editing ? `ব্যাচ এডিট: ${editing.titleBn}` : "নতুন ব্যাচ"}</h1>
      <p className="text-sm text-muted">
        একটা ব্যাচে এক বা একাধিক ম্যাচ রাখো, যেমন &quot;UCL নাইট ৬&quot; বা &quot;লা লিগা ম্যাচডে ৩&quot;। ফ্যানরা এক টিকিটে সব ম্যাচের স্কোর দেবে, প্রতিটা ম্যাচ নিজের কিকঅফে লক হবে।
      </p>
      <ActionForm action={upsertRound} key={editing?.id ?? "new"} resetOnSuccess={!editing}>
        {editing && <input type="hidden" name="id" value={editing.id} />}
        <Field label="ব্যাচের নাম (বাংলা)">
          <input name="titleBn" className="input" defaultValue={editing?.titleBn} placeholder="UCL নাইট ৬" required />
        </Field>
        <Field label="ইংরেজি নাম (শেয়ার ছবিতে দেখাবে)">
          <input name="titleEn" className="input" defaultValue={editing?.titleEn ?? ""} placeholder="UCL Night 6" />
        </Field>
        <Field label="ছোট বর্ণনা (ঐচ্ছিক)">
          <input name="subtitleBn" className="input" defaultValue={editing?.subtitleBn ?? ""} placeholder="মঙ্গল ও বুধবার রাতের ৩টা বড় ম্যাচ" />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="লিগ (ঐচ্ছিক)">
            <select name="competitionId" className="input" defaultValue={comps.find((c) => c.nameBn === editing?.competition?.nameBn)?.id ?? ""}>
              <option value="">মিক্সড</option>
              {comps.map((c) => <option key={c.id} value={c.id}>{c.nameBn}</option>)}
            </select>
          </Field>
          <Field label="slug (লিংক)">
            <input name="slug" className="input" defaultValue={editing?.slug ?? ""} placeholder="ucl-night-6" />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="স্পনসর">
            <select name="sponsorId" className="input" defaultValue={editing?.sponsorId ?? ""}>
              <option value="">নেই</option>
              {sps.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <Field label="ক্রম (ছোট আগে)">
            <input name="sortOrder" type="number" className="input" defaultValue={0} />
          </Field>
        </div>
        <label className="flex items-center gap-2"><input type="checkbox" name="isFeatured" defaultChecked={editing?.isFeatured} /> হোমের উপরে বড় করে দেখাও</label>

        <fieldset className="rounded-xl border border-line p-3">
          <legend className="px-1 text-sm text-muted">এই ব্যাচের ম্যাচ</legend>
          {pickable.length === 0 && <p className="text-sm text-muted">আগে ম্যাচ যোগ করো।</p>}
          <ul className="max-h-72 space-y-1.5 overflow-y-auto">
            {pickable.map((m) => (
              <li key={m.id}>
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" name="matchIds" value={m.id} defaultChecked={!!editing && m.roundId === editing.id} className="mt-1" />
                  <span>
                    <b>{m.home.nameEn} vs {m.away.nameEn}</b>
                    <span className="block text-xs text-muted">
                      {m.competition.nameBn}, {bnKickoff(m.kickoffAt)}
                      {m.roundId && m.roundId !== editing?.id ? `, এখন আছে: ${roundName.get(m.roundId)}` : ""}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      </ActionForm>
      {editing && <Link href="/admin/rounds" className="block text-center text-sm text-muted underline">নতুন ব্যাচ বানাও</Link>}

        </>
      }
    >
      <h2 className="font-display text-xl font-bold">সব ব্যাচ</h2>
      <ul className="card divide-y divide-line text-sm">
        {list.length === 0 && <li className="p-3 text-muted">এখনো কোনো ব্যাচ নেই</li>}
        {list.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-2 p-3">
            <a href={`/admin/rounds?id=${r.id}`} className="flex-1">
              <b>{r.titleBn}</b> {r.isFeatured && "⭐"}
              <span className="block text-xs text-muted">{toBn(r.matches.length)}টা ম্যাচ, /r/{r.slug}</span>
            </a>
            <Link href={`/r/${r.slug}`} className="text-xs text-accent">দেখো</Link>
          </li>
        ))}
      </ul>
    </Split>
  );
}
