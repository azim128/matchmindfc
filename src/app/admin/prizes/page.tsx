import Link from "next/link";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { prizes, rounds, sponsors } from "@/db/schema";
import { deletePrize, upsertPrize } from "@/app/actions/admin";
import { ImageInput } from "@/components/admin/ImageInput";
import { Split } from "@/components/admin/AdminNav";
import { ActionForm, Field } from "@/components/admin/ActionForm";
import { PrizeScope } from "@/components/admin/PrizeScope";
import { SmallActionButton } from "@/components/admin/DeleteButton";
import { bnDate, monthStart, toBn, weekStart } from "@/lib/format";
import { getAllRoundsAdmin } from "@/lib/rounds";
import { getWinners } from "@/lib/winners";

const DAY = 86_400_000;
const BN_MONTH = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];

export default async function AdminPrizes({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const id = (await searchParams).id;
  const [list, sps, allRounds] = await Promise.all([
    db
      .select({ p: prizes, roundTitle: rounds.titleBn, roundSlug: rounds.slug, sponsorName: sponsors.name })
      .from(prizes)
      .leftJoin(rounds, eq(rounds.id, prizes.roundId))
      .leftJoin(sponsors, eq(sponsors.id, prizes.sponsorId))
      .orderBy(desc(prizes.periodStart))
      .limit(40),
    db.select().from(sponsors).orderBy(asc(sponsors.name)),
    getAllRoundsAdmin(),
  ]);
  const editing = list.find((x) => x.p.id === id)?.p;

  const ws = weekStart();
  const weeks = [-2, -1, 0, 1, 2, 3, 4].map((i) => {
    const start = new Date(ws.getTime() + i * 7 * DAY);
    const v = start.toISOString().slice(0, 10);
    return { value: v, label: `${i === 0 ? "এই সপ্তাহ" : i === 1 ? "পরের সপ্তাহ" : i === -1 ? "গত সপ্তাহ" : ""} ${bnDate(start)} - ${bnDate(new Date(start.getTime() + 6 * DAY))}`.trim() };
  });
  const ms = monthStart(); // Dhaka month start, as a UTC instant (18:00 the day before)
  const base = new Date(ms.getTime() + 6 * 3600_000);
  const months = [-1, 0, 1, 2].map((i) => {
    const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + i, 1));
    return { value: d.toISOString().slice(0, 10), label: `${BN_MONTH[d.getUTCMonth()]} ${toBn(d.getUTCFullYear())}` };
  });
  const roundOpts = allRounds.map((r) => ({ value: r.id, label: r.titleBn }));

  // Winner choices come from the editing prize's own board (that batch, week or month).
  const scopeKey = editing
    ? editing.periodType === "round"
      ? `r-${list.find((x) => x.p.id === editing.id)?.roundSlug}`
      : editing.periodType === "week"
        ? `week-${editing.periodStart}`
        : `month-${editing.periodStart.slice(0, 7)}`
    : null;
  const board = scopeKey ? await getWinners(scopeKey, 10) : null;

  const typeLabel = { round: "ব্যাচ", week: "সাপ্তাহিক", month: "মাসিক" } as const;
  const scopeLabel = (x: (typeof list)[number]) =>
    x.p.periodType === "round"
      ? x.roundTitle ?? "মুছে ফেলা ব্যাচ"
      : x.p.periodType === "week"
        ? `${bnDate(new Date(`${x.p.periodStart}T00:00:00Z`))} থেকে ৭ দিন`
        : `${BN_MONTH[Number(x.p.periodStart.slice(5, 7)) - 1]} ${toBn(x.p.periodStart.slice(0, 4))}`;

  return (
    <Split
      form={
        <>
          <h1 className="font-display text-2xl font-bold">{editing ? "পুরস্কার এডিট" : "নতুন পুরস্কার"}</h1>
          {editing && <Link href="/admin/prizes" className="text-sm text-accent">+ নতুন পুরস্কার</Link>}
          <ActionForm action={upsertPrize} key={editing?.id ?? "new"}>
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <PrizeScope
              type={editing?.periodType ?? "round"}
              roundId={editing?.roundId ?? null}
              periodStart={editing?.periodStart ?? ws.toISOString().slice(0, 10)}
              rounds={roundOpts}
              weeks={weeks}
              months={months}
            />
            <Field label="পুরস্কার (বাংলা)"><input name="titleBn" className="input" defaultValue={editing?.titleBn} placeholder="১৫০ টাকা মোবাইল রিচার্জ" required /></Field>
            <Field label="বর্ণনা"><textarea name="descriptionBn" className="input min-h-16 py-2" defaultValue={editing?.descriptionBn ?? ""} /></Field>
            <Field label="স্পনসর">
              <select name="sponsorId" className="input" defaultValue={editing?.sponsorId ?? ""}><option value="">MatchMind নিজে</option>{sps.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            </Field>
            {editing && (
              <Field label="বিজয়ী">
                <select name="winnerUserId" className="input" defaultValue={editing.winnerUserId ?? ""}>
                  <option value="">এখনো ঠিক হয়নি</option>
                  {board?.rows.map((t) => <option key={t.userId} value={t.userId}>{toBn(t.rank)}. {t.name} ({toBn(t.points)} পয়েন্ট)</option>)}
                </select>
              </Field>
            )}
            <ImageInput name="image" label="পুরস্কারের ছবি" current={editing?.imageUrl} shape="wide" />
          </ActionForm>
          <p className="text-xs text-muted">ব্যাচের পুরস্কার ব্যাচ কার্ডে দেখাবে, সাপ্তাহিক/মাসিক পুরস্কার হোমে আর লিডারবোর্ডে, শুধু ওই সপ্তাহ বা মাসে।</p>
        </>
      }
    >
      <section className="card p-4">
        <h2 className="mb-3 font-bold">সব পুরস্কার</h2>
        {list.length === 0 ? (
          <p className="text-sm text-muted">এখনো কোনো পুরস্কার নেই।</p>
        ) : (
          <ul className="divide-y divide-line/60 text-sm">
            {list.map((x) => (
              <li key={x.p.id} className="flex items-center gap-3 py-2.5">
                <Link href={`/admin/prizes?id=${x.p.id}`} className="min-w-0 flex-1">
                  <p className="font-semibold">{x.p.titleBn}</p>
                  <p className="text-xs text-muted">
                    <span className="rounded bg-line/60 px-1.5 py-0.5 text-chalk">{typeLabel[x.p.periodType]}</span> {scopeLabel(x)}
                    {x.sponsorName && ` · স্পনসর: ${x.sponsorName}`}
                    {x.p.winnerUserId && " · বিজয়ী ঠিক হয়েছে"}
                  </p>
                </Link>
                <Link
                  href={`/admin/winners?key=${x.p.periodType === "round" ? `r-${x.roundSlug}` : x.p.periodType === "week" ? `week-${x.p.periodStart}` : `month-${x.p.periodStart.slice(0, 7)}`}`}
                  className="text-xs text-accent"
                >
                  বিজয়ী
                </Link>
                <SmallActionButton label="মুছো" onAction={deletePrize.bind(null, x.p.id)} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </Split>
  );
}
