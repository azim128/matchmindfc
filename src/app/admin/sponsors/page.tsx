/* eslint-disable @next/next/no-img-element */
import { asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { sponsorPlacements, sponsors } from "@/db/schema";
import { deletePlacement, upsertPlacement, upsertSponsor } from "@/app/actions/admin";
import { ImageInput } from "@/components/admin/ImageInput";
import { Split } from "@/components/admin/AdminNav";
import { ActionForm, Field } from "@/components/admin/ActionForm";
import { SmallActionButton } from "@/components/admin/DeleteButton";
import { toBn } from "@/lib/format";
import { getAllMatchesAdmin } from "@/lib/queries";

const SLOTS: Record<string, string> = {
  header: "Powered by (হোমের উপরে)",
  match: "ম্যাচ স্পনসর",
  share_card: "শেয়ার কার্ড ফুটার",
  prize: "সাপ্তাহিক পুরস্কার",
  post_predict: "প্রেডিকশনের পরে অফার",
};

const d = (x: Date | null) => (x ? new Date(x.getTime() + 6 * 3600_000).toISOString().slice(0, 10) : "");

export default async function AdminSponsors({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const sid = (await searchParams).s;
  const [list, matchesList, report] = await Promise.all([
    db.select().from(sponsors).orderBy(asc(sponsors.name)),
    getAllMatchesAdmin(),
    db.execute<{ sponsor_id: string; impressions: number; clicks: number }>(sql`
      select sponsor_id,
             count(*) filter (where type = 'sponsor_impression')::int as impressions,
             count(*) filter (where type = 'sponsor_click')::int as clicks
        from events where sponsor_id is not null group by sponsor_id`),
  ]);
  const rep = new Map(report.rows.map((r) => [r.sponsor_id, r]));
  const editing = list.find((s) => s.id === sid);
  const placements = editing
    ? await db.select().from(sponsorPlacements).where(eq(sponsorPlacements.sponsorId, editing.id)).orderBy(desc(sponsorPlacements.priority))
    : [];
  // Per-sponsor report: predictions and shares on the matches they sponsor.
  const matchReport = editing
    ? (
        await db.execute<{ predictions: number; shares: number }>(sql`
          select (select count(*) from predictions p join matches m on m.id = p.match_id where m.sponsor_id = ${editing.id})::int as predictions,
                 (select count(*) from events e join matches m on m.id = e.match_id where e.type = 'share' and m.sponsor_id = ${editing.id})::int as shares`)
      ).rows[0]
    : null;

  return (
    <Split
      form={
        <>
      <h1 className="font-display text-2xl font-bold">{editing ? `স্পনসর: ${editing.name}` : "নতুন স্পনসর"}</h1>
      {editing && (
        <section className="card p-4">
          <h2 className="mb-2 font-bold">রিপোর্ট (স্ক্রিনশট নিয়ে ব্র্যান্ডকে পাঠাও)</h2>
          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="rounded-xl bg-surface-2 p-3"><p className="text-2xl font-bold">{toBn(rep.get(editing.id)?.impressions ?? 0)}</p><p className="text-xs text-muted">বার দেখানো হয়েছে</p></div>
            <div className="rounded-xl bg-surface-2 p-3"><p className="text-2xl font-bold">{toBn(rep.get(editing.id)?.clicks ?? 0)}</p><p className="text-xs text-muted">ক্লিক</p></div>
            <div className="rounded-xl bg-surface-2 p-3"><p className="text-2xl font-bold">{toBn(matchReport?.predictions ?? 0)}</p><p className="text-xs text-muted">স্পনসর করা ম্যাচে প্রেডিকশন</p></div>
            <div className="rounded-xl bg-surface-2 p-3"><p className="text-2xl font-bold">{toBn(matchReport?.shares ?? 0)}</p><p className="text-xs text-muted">স্পনসর করা ম্যাচে শেয়ার</p></div>
          </div>
        </section>
      )}
      <ActionForm action={upsertSponsor} key={editing?.id ?? "new"} resetOnSuccess={!editing}>
        {editing && <input type="hidden" name="id" value={editing.id} />}
        <Field label="ব্র্যান্ডের নাম"><input name="name" className="input" defaultValue={editing?.name} required /></Field>
        <Field label="লিংক"><input name="linkUrl" type="url" className="input" defaultValue={editing?.linkUrl ?? ""} /></Field>
        <Field label="এক লাইনের ট্যাগলাইন (বাংলা)"><input name="taglineBn" className="input" defaultValue={editing?.taglineBn ?? ""} /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="শুরু"><input name="activeFrom" type="date" className="input" defaultValue={d(editing?.activeFrom ?? null)} /></Field>
          <Field label="শেষ"><input name="activeTo" type="date" className="input" defaultValue={d(editing?.activeTo ?? null)} /></Field>
        </div>
        <ImageInput name="logo" label="ব্র্যান্ডের লোগো" current={editing?.logoUrl} shape="wide" />
        <label className="flex items-center gap-2"><input type="checkbox" name="isActive" defaultChecked={editing?.isActive ?? true} /> চালু</label>
      </ActionForm>

      {editing && (
        <>
          <h2 className="font-bold">স্লট</h2>
          <ul className="card divide-y divide-line text-sm">
            {placements.length === 0 && <li className="p-3 text-muted">কোনো স্লট নেই</li>}
            {placements.map((p) => (
              <li key={p.id} className="flex items-center justify-between p-3">
                <span>{SLOTS[p.slot]}{p.matchId ? " (নির্দিষ্ট ম্যাচ)" : ""} · priority {p.priority}</span>
                <SmallActionButton label="মুছো" onAction={deletePlacement.bind(null, p.id)} />
              </li>
            ))}
          </ul>
          <ActionForm action={upsertPlacement} submit="স্লট যোগ করো">
            <input type="hidden" name="sponsorId" value={editing.id} />
            <Field label="স্লট">
              <select name="slot" className="input">{Object.entries(SLOTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </Field>
            <Field label="নির্দিষ্ট ম্যাচ (ঐচ্ছিক)">
              <select name="matchId" className="input">
                <option value="">সব ম্যাচ</option>
                {matchesList.map((m) => <option key={m.id} value={m.id}>{m.home.nameEn} vs {m.away.nameEn}</option>)}
              </select>
            </Field>
            <Field label="Priority"><input name="priority" type="number" defaultValue={0} className="input" /></Field>
          </ActionForm>
        </>
      )}

        </>
      }
    >
      <h2 className="font-display text-xl font-bold">সব স্পনসর</h2>
      <ul className="card divide-y divide-line">
        {list.map((s) => (
          <li key={s.id}>
            <a href={`/admin/sponsors?s=${s.id}`} className="flex items-center gap-3 p-3 text-sm">
              {s.logoUrl && <img src={s.logoUrl} alt="" width={28} height={28} className="rounded" />}
              <span className="flex-1">{s.name} {!s.isActive && <span className="text-muted">(বন্ধ)</span>}</span>
              <span className="text-xs text-muted">{toBn(rep.get(s.id)?.impressions ?? 0)} / {toBn(rep.get(s.id)?.clicks ?? 0)}</span>
            </a>
          </li>
        ))}
      </ul>
      {editing && <a href="/admin/sponsors" className="block text-center text-sm text-muted underline">নতুন স্পনসর যোগ করো</a>}
    </Split>
  );
}
