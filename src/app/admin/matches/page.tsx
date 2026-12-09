import Link from "next/link";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { competitions, rounds, sponsors, teams } from "@/db/schema";
import { upsertMatch } from "@/app/actions/admin";
import { TeamBadge } from "@/components/TeamBadge";
import { Split } from "@/components/admin/AdminNav";
import { ActionForm, Field } from "@/components/admin/ActionForm";
import { bnKickoff } from "@/lib/format";
import { getAllMatchesAdmin, getMatchById } from "@/lib/queries";

function dhakaInput(d: Date) {
  return new Date(d.getTime() + 6 * 3600_000).toISOString().slice(0, 16);
}

export default async function AdminMatches({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const editId = (await searchParams).edit;
  const [comps, allTeams, allSponsors, allRounds, list, editing] = await Promise.all([
    db.select().from(competitions).orderBy(asc(competitions.nameEn)),
    db.select().from(teams).orderBy(asc(teams.nameEn)),
    db.select().from(sponsors).orderBy(asc(sponsors.name)),
    db.select({ id: rounds.id, titleBn: rounds.titleBn }).from(rounds).orderBy(asc(rounds.titleBn)),
    getAllMatchesAdmin(),
    editId ? getMatchById(editId) : null,
  ]);
  const teamOpts = allTeams.map((t) => <option key={t.id} value={t.id}>{t.nameEn}</option>);
  return (
    <Split
      form={
        <>
      <h1 className="font-display text-2xl font-bold">{editing ? "ম্যাচ এডিট" : "নতুন ম্যাচ"}</h1>
      <ActionForm action={upsertMatch} key={editing?.id ?? "new"}>
        {editing && <input type="hidden" name="id" value={editing.id} />}
        <Field label="লিগ">
          <select name="competitionId" className="input" defaultValue={editing?.competition.id} required>
            <option value="">বাছো</option>
            {comps.map((c) => <option key={c.id} value={c.id}>{c.nameBn}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="হোম দল"><select name="homeTeamId" className="input" defaultValue={editing?.home.id} required><option value="">বাছো</option>{teamOpts}</select></Field>
          <Field label="অ্যাওয়ে দল"><select name="awayTeamId" className="input" defaultValue={editing?.away.id} required><option value="">বাছো</option>{teamOpts}</select></Field>
        </div>
        <Field label="কিকঅফ (বাংলাদেশ সময়)">
          <input type="datetime-local" name="kickoff" className="input" defaultValue={editing ? dhakaInput(editing.kickoffAt) : undefined} required />
        </Field>
        <Field label="স্ট্যাটাস">
          <select name="status" className="input" defaultValue={editing?.status ?? "scheduled"}>
            <option value="scheduled">scheduled</option>
            <option value="live">live</option>
            <option value="postponed">postponed (স্থগিত)</option>
          </select>
        </Field>
        <Field label="প্রিভিউ/রিভিউ ভিডিও লিংক (YouTube/Facebook)"><input name="videoUrl" className="input" defaultValue={editing?.videoUrl ?? ""} /></Field>
        <Field label="প্রিভিউ লেখা (বাংলা)"><textarea name="previewBn" className="input min-h-20 py-2" defaultValue={editing?.previewBn ?? ""} /></Field>
        <Field label="ব্যাচ (ঐচ্ছিক)">
          <select name="roundId" className="input" defaultValue={editing?.roundId ?? ""}>
            <option value="">কোনো ব্যাচে না (আলাদা ম্যাচ)</option>
            {allRounds.map((r) => <option key={r.id} value={r.id}>{r.titleBn}</option>)}
          </select>
        </Field>
        <Field label="ম্যাচ স্পনসর">
          <select name="sponsorId" className="input" defaultValue={editing?.sponsorId ?? ""}>
            <option value="">নেই</option>
            {allSponsors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <label className="flex items-center gap-2"><input type="checkbox" name="isFeatured" defaultChecked={editing?.isFeatured} /> ফিচার্ড (উপরে দেখাবে)</label>
      </ActionForm>
      {editing && <Link href="/admin/matches" className="block text-center text-sm text-muted underline">নতুন ম্যাচ যোগ করো</Link>}

        </>
      }
    >
      <h2 className="font-display text-xl font-bold">সব ম্যাচ</h2>
      <ul className="card divide-y divide-line">
        {list.map((m) => (
          <li key={m.id} className={`flex items-center gap-3 p-3 text-sm ${m.id === editing?.id ? "bg-surface-2" : ""}`}>
            <TeamBadge team={m.home} size={30} />
            <TeamBadge team={m.away} size={30} />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{m.home.nameEn} vs {m.away.nameEn} {m.isFeatured && "⭐"}</p>
              <p className="text-xs text-muted">{m.competition.nameBn} · {bnKickoff(m.kickoffAt)} · {m.status}</p>
            </div>
            <Link href={`/admin/matches?edit=${m.id}`} className="text-primary">এডিট</Link>
          </li>
        ))}
      </ul>
    </Split>
  );
}
