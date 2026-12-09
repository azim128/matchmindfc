/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { competitions, teams } from "@/db/schema";
import { upsertCompetition, upsertTeam } from "@/app/actions/admin";
import { ActionForm, Field } from "@/components/admin/ActionForm";
import { ImageInput } from "@/components/admin/ImageInput";
import { BulkLogoUpload } from "@/components/admin/BulkLogoUpload";
import { Split } from "@/components/admin/AdminNav";
import { TeamBadge } from "@/components/TeamBadge";
import { toBn } from "@/lib/format";

export default async function AdminTeams({ searchParams }: { searchParams: Promise<{ team?: string; comp?: string; nologo?: string }> }) {
  const sp = await searchParams;
  const [allTeams, comps] = await Promise.all([
    db.select().from(teams).orderBy(asc(teams.nameEn)),
    db.select().from(competitions).orderBy(asc(competitions.nameEn)),
  ]);
  const t = allTeams.find((x) => x.id === sp.team);
  const c = comps.find((x) => x.id === sp.comp);
  const missing = allTeams.filter((x) => !x.logoUrl).length;
  const shown = sp.nologo ? allTeams.filter((x) => !x.logoUrl) : allTeams;

  return (
    <div className="space-y-10">
      <Split
        form={
          <>
            <h1 className="font-display text-2xl font-bold">{t ? `দল এডিট: ${t.nameEn}` : "নতুন দল"}</h1>
            <ActionForm action={upsertTeam} key={t?.id ?? "new-team"} resetOnSuccess={!t}>
              {t && <input type="hidden" name="id" value={t.id} />}
              <ImageInput name="logo" label="দলের লোগো" current={t?.logoUrl} />
              <div className="grid grid-cols-2 gap-2">
                <Field label="ইংরেজি নাম"><input name="nameEn" className="input" defaultValue={t?.nameEn} required /></Field>
                <Field label="বাংলা নাম"><input name="nameBn" className="input" defaultValue={t?.nameBn} required /></Field>
                <Field label="ছোট নাম (৩-৪ অক্ষর)"><input name="shortName" className="input" defaultValue={t?.shortName} maxLength={4} required /></Field>
                <Field label="রঙ (লোগো না থাকলে)"><input name="color" type="color" className="input" defaultValue={t?.color ?? "#22C55E"} /></Field>
              </div>
            </ActionForm>
            {t && <Link href="/admin/teams" className="block text-center text-sm text-muted underline">নতুন দল যোগ করো</Link>}
            <BulkLogoUpload />
          </>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-bold">সব দল ({toBn(allTeams.length)})</h2>
          <div className="flex gap-2 text-sm">
            <Link href="/admin/teams" className={`rounded-full border px-3 py-1.5 ${!sp.nologo ? "border-accent text-accent" : "border-line text-muted"}`}>সব</Link>
            <Link href="/admin/teams?nologo=1" className={`rounded-full border px-3 py-1.5 ${sp.nologo ? "border-accent text-accent" : "border-line text-muted"}`}>লোগো নেই ({toBn(missing)})</Link>
          </div>
        </div>
        <p className="text-sm text-muted">দলে ক্লিক করে লোগো আপলোড করো। লোগো না থাকলে দলের রঙে একটা শিল্ড দেখায়।</p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-6">
          {shown.map((x) => (
            <Link key={x.id} href={`/admin/teams?team=${x.id}${sp.nologo ? "&nologo=1" : ""}`}
              className={`card relative flex flex-col items-center gap-2 p-3 text-center text-xs hover:border-accent ${x.id === t?.id ? "border-accent" : ""}`}>
              <TeamBadge team={x} size={44} />
              <span className="line-clamp-2">{x.nameEn}</span>
              {!x.logoUrl && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-accent" title="লোগো নেই" />}
            </Link>
          ))}
        </div>
      </Split>

      <Split
        form={
          <>
            <h2 className="font-display text-2xl font-bold">{c ? `লিগ এডিট: ${c.nameEn}` : "নতুন লিগ"}</h2>
            <ActionForm action={upsertCompetition} key={c?.id ?? "new-comp"} resetOnSuccess={!c}>
              {c && <input type="hidden" name="id" value={c.id} />}
              <ImageInput name="logo" label="লিগের লোগো" current={c?.logoUrl} />
              <div className="grid grid-cols-2 gap-2">
                <Field label="ইংরেজি নাম"><input name="nameEn" className="input" defaultValue={c?.nameEn} required /></Field>
                <Field label="বাংলা নাম"><input name="nameBn" className="input" defaultValue={c?.nameBn} required /></Field>
              </div>
              <Field label="slug (যেমন epl)"><input name="slug" className="input" defaultValue={c?.slug} required /></Field>
            </ActionForm>
            {c && <Link href="/admin/teams" className="block text-center text-sm text-muted underline">নতুন লিগ যোগ করো</Link>}
          </>
        }
      >
        <h2 className="font-display text-xl font-bold">সব লিগ ({toBn(comps.length)})</h2>
        <ul className="card divide-y divide-line">
          {comps.map((x) => (
            <li key={x.id}>
              <Link href={`/admin/teams?comp=${x.id}`} className="flex items-center gap-3 p-3 text-sm hover:bg-surface-2">
                <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg bg-chalk/95 p-1">
                  {x.logoUrl ? <img src={x.logoUrl} alt="" className="h-full w-full object-contain" /> : <span className="text-[10px] font-bold text-bg">{x.slug.toUpperCase()}</span>}
                </span>
                <span className="flex-1">{x.nameBn} <span className="text-muted">({x.nameEn})</span></span>
                <span className="text-muted">{x.slug}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Split>
    </div>
  );
}
