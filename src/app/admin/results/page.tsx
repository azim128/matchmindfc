import { setResult } from "@/app/actions/admin";
import { ActionForm } from "@/components/admin/ActionForm";
import { bnKickoff, toBn } from "@/lib/format";
import { getAllMatchesAdmin } from "@/lib/queries";
import { autoResultsConfigured } from "@/lib/auto-results";
import { SyncButton } from "@/components/admin/SyncButton";

export default async function AdminResults() {
  const all = await getAllMatchesAdmin();
  const started = all.filter((m) => m.kickoffAt <= new Date() && m.status !== "postponed");
  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold">ফলাফল</h1>
      <section className="card space-y-2 p-4">
        <h2 className="font-bold">অটো ফলাফল</h2>
        {autoResultsConfigured() ? (
          <p className="text-sm text-muted">চালু। ম্যাচ শুরুর পর থেকে প্রতি ১০ মিনিটে স্কোর আনা হয়, ম্যাচ শেষ হলে নিজে থেকে ফল বসে আর পয়েন্ট হিসাব হয়। শেষ হওয়ার পর আরো ১ ঘণ্টা চেক করে, স্কোর বদলালে ঠিক করে নেয়। তুমি হাতে ফল বসালে অটো সেটা বদলায় না।</p>
        ) : (
          <p className="text-sm text-danger">বন্ধ। Vercel-এ FOOTBALL_DATA_TOKEN যোগ করলে চালু হবে।</p>
        )}
        <SyncButton />
      </section>
      <p className="text-sm text-muted">শুধু ৯০ মিনিট + ইনজুরি টাইমের স্কোর। ভুল হলে ঠিক করে আবার সেভ করো, সব পয়েন্ট নতুন করে হিসাব হবে।</p>
      {!started.length && <p className="card p-4 text-center text-muted">এখনো কোনো ম্যাচ শুরু হয়নি</p>}
      <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
      {started.map((m) => (
        <ActionForm key={m.id} action={setResult} submit={m.status === "finished" ? "ফলাফল ঠিক করো" : "ফলাফল সেভ করো"}>
          <input type="hidden" name="matchId" value={m.id} />
          <p className="text-xs text-muted">{m.competition.nameBn} · {bnKickoff(m.kickoffAt)}</p>
          <div className="flex items-center gap-2">
            <span className="flex-1 text-right font-semibold">{m.home.nameEn}</span>
            <input name="home" type="number" min={0} max={20} inputMode="numeric" defaultValue={m.homeScore ?? ""} className="input w-16 text-center" required />
            <span>-</span>
            <input name="away" type="number" min={0} max={20} inputMode="numeric" defaultValue={m.awayScore ?? ""} className="input w-16 text-center" required />
            <span className="flex-1 font-semibold">{m.away.nameEn}</span>
          </div>
          {m.status === "finished" && <p className="text-xs text-accent">বর্তমান ফল: {toBn(m.homeScore)}-{toBn(m.awayScore)} ({m.resultSource === "auto" ? "অটো" : "হাতে বসানো"})</p>}
          {m.status === "live" && <p className="text-xs text-primary">চলছে: {toBn(m.homeScore ?? 0)}-{toBn(m.awayScore ?? 0)}</p>}
        </ActionForm>
      ))}
      </div>
    </div>
  );
}
