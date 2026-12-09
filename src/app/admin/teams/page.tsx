import { asc } from "drizzle-orm";
import { db } from "@/db";
import { competitions, teams } from "@/db/schema";
import { upsertCompetition, upsertTeam } from "@/app/actions/admin";
import { ActionForm, Field } from "@/components/admin/ActionForm";
import { TeamBadge } from "@/components/TeamBadge";

export default async function AdminTeams({ searchParams }: { searchParams: Promise<{ team?: string; comp?: string }> }) {
  const sp = await searchParams;
  const [allTeams, comps] = await Promise.all([db.select().from(teams).orderBy(asc(teams.nameEn)), db.select().from(competitions).orderBy(asc(competitions.nameEn))]);
  const t = allTeams.find((x) => x.id === sp.team);
  const c = comps.find((x) => x.id === sp.comp);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">{t ? `দল এডিট: ${t.nameEn}` : "নতুন দল"}</h1>
      <ActionForm action={upsertTeam} key={t?.id ?? "new-team"} resetOnSuccess={!t}>
        {t && <input type="hidden" name="id" value={t.id} />}
        <div className="grid grid-cols-2 gap-2">
          <Field label="ইংরেজি নাম"><input name="nameEn" className="input" defaultValue={t?.nameEn} required /></Field>
          <Field label="বাংলা নাম"><input name="nameBn" className="input" defaultValue={t?.nameBn} required /></Field>
          <Field label="ছোট নাম (৩-৪ অক্ষর)"><input name="shortName" className="input" defaultValue={t?.shortName} maxLength={4} required /></Field>
          <Field label="রঙ"><input name="color" type="color" className="input" defaultValue={t?.color ?? "#22C55E"} /></Field>
        </div>
        <Field label="লোগো আপলোড (সর্বোচ্চ ২ MB)"><input name="logo" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="input py-2" /></Field>
      </ActionForm>

      <h2 className="font-bold">দল ({allTeams.length})</h2>
      <div className="grid grid-cols-3 gap-2">
        {allTeams.map((x) => (
          <a key={x.id} href={`/admin/teams?team=${x.id}`} className="card flex flex-col items-center gap-1 p-2 text-center text-xs">
            <TeamBadge team={x} size={36} />
            {x.nameEn}
          </a>
        ))}
      </div>

      <h2 className="pt-4 text-xl font-bold">{c ? `লিগ এডিট: ${c.nameEn}` : "নতুন লিগ"}</h2>
      <ActionForm action={upsertCompetition} key={c?.id ?? "new-comp"} resetOnSuccess={!c}>
        {c && <input type="hidden" name="id" value={c.id} />}
        <div className="grid grid-cols-2 gap-2">
          <Field label="ইংরেজি নাম"><input name="nameEn" className="input" defaultValue={c?.nameEn} required /></Field>
          <Field label="বাংলা নাম"><input name="nameBn" className="input" defaultValue={c?.nameBn} required /></Field>
        </div>
        <Field label="slug (যেমন epl)"><input name="slug" className="input" defaultValue={c?.slug} required /></Field>
        <Field label="লোগো"><input name="logo" type="file" accept="image/*" className="input py-2" /></Field>
      </ActionForm>
      <ul className="card divide-y divide-line">
        {comps.map((x) => (
          <li key={x.id}><a href={`/admin/teams?comp=${x.id}`} className="flex justify-between p-3 text-sm"><span>{x.nameBn}</span><span className="text-muted">{x.slug}</span></a></li>
        ))}
      </ul>
    </div>
  );
}
