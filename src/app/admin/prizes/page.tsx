import { asc, desc } from "drizzle-orm";
import { db } from "@/db";
import { prizes, sponsors } from "@/db/schema";
import { upsertPrize } from "@/app/actions/admin";
import { ImageInput } from "@/components/admin/ImageInput";
import { Split } from "@/components/admin/AdminNav";
import { ActionForm, Field } from "@/components/admin/ActionForm";
import { maskPhone, toBn, weekStart } from "@/lib/format";
import { getLeaderboard } from "@/lib/queries";
import { inArray } from "drizzle-orm";
import { users } from "@/db/schema";

export default async function AdminPrizes({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const id = (await searchParams).id;
  const [list, sps, top] = await Promise.all([
    db.select().from(prizes).orderBy(desc(prizes.periodStart)).limit(30),
    db.select().from(sponsors).orderBy(asc(sponsors.name)),
    getLeaderboard("week"),
  ]);
  const editing = list.find((p) => p.id === id);
  const top10 = top.slice(0, 10);
  const contacts = top10.length ? await db.select({ id: users.id, phone: users.phone, email: users.email }).from(users).where(inArray(users.id, top10.map((t) => t.userId))) : [];
  const contact = new Map(contacts.map((c) => [c.id, c]));
  const winners = new Set(list.map((p) => p.winnerUserId).filter(Boolean));
  return (
    <Split
      form={
        <>
      <h1 className="font-display text-2xl font-bold">{editing ? "পুরস্কার এডিট" : "নতুন পুরস্কার"}</h1>
      <ActionForm action={upsertPrize} key={editing?.id ?? "new"}>
        {editing && <input type="hidden" name="id" value={editing.id} />}
        <div className="grid grid-cols-2 gap-2">
          <Field label="ধরন">
            <select name="periodType" className="input" defaultValue={editing?.periodType ?? "week"}><option value="week">সাপ্তাহিক</option><option value="month">মাসিক</option></select>
          </Field>
          <Field label="শুরুর তারিখ"><input name="periodStart" type="date" className="input" defaultValue={editing?.periodStart ?? weekStart().toISOString().slice(0, 10)} required /></Field>
        </div>
        <Field label="শিরোনাম (বাংলা)"><input name="titleBn" className="input" defaultValue={editing?.titleBn} required /></Field>
        <Field label="বর্ণনা"><textarea name="descriptionBn" className="input min-h-16 py-2" defaultValue={editing?.descriptionBn ?? ""} /></Field>
        <Field label="স্পনসর">
          <select name="sponsorId" className="input" defaultValue={editing?.sponsorId ?? ""}><option value="">MatchMind নিজে</option>{sps.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        </Field>
        <Field label="বিজয়ী">
          <select name="winnerUserId" className="input" defaultValue={editing?.winnerUserId ?? ""}>
            <option value="">এখনো ঠিক হয়নি</option>
            {top10.map((t) => <option key={t.userId} value={t.userId}>{t.name} ({t.points})</option>)}
          </select>
        </Field>
        <ImageInput name="image" label="পুরস্কারের ছবি" current={editing?.imageUrl} shape="wide" />
      </ActionForm>

        </>
      }
    >
      <section className="card p-4">
        <h2 className="mb-2 font-bold">এই সপ্তাহের টপ ১০</h2>
        <p className="mb-2 text-xs text-muted">পুরস্কারের আগে ফোনে কল করে যাচাই করো। পুরো নম্বর দেখা যায় শুধু বিজয়ীর।</p>
        <ol className="space-y-1 text-sm">
          {top10.map((t, i) => {
            const c = contact.get(t.userId);
            return (
              <li key={t.userId} className="flex justify-between gap-2">
                <span>{toBn(i + 1)}. {t.name}</span>
                <span className="text-muted">{winners.has(t.userId) ? c?.phone ?? c?.email : maskPhone(c?.phone) || "ইমেইল অ্যাকাউন্ট"}</span>
                <b className="text-accent">{toBn(t.points)}</b>
              </li>
            );
          })}
        </ol>
      </section>

      <ul className="card divide-y divide-line text-sm">
        {list.map((p) => (
          <li key={p.id}><a className="flex justify-between p-3" href={`/admin/prizes?id=${p.id}`}><span>{p.titleBn}</span><span className="text-muted">{p.periodType} · {p.periodStart}</span></a></li>
        ))}
      </ul>
    </Split>
  );
}
