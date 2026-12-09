import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { contactMessages } from "@/db/schema";
import { setMessageStatus } from "@/app/actions/admin";
import { SmallActionButton } from "@/components/admin/DeleteButton";
import { KINDS, type ContactKind } from "@/lib/contact";
import { bnKickoff, toBn } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminMessages({ searchParams }: { searchParams: Promise<{ show?: string; kind?: string }> }) {
  const sp = await searchParams;
  const show = sp.show === "done" ? "done" : sp.show === "all" ? "all" : "new";
  const kind = sp.kind && sp.kind in KINDS ? sp.kind : null;
  const conds = [];
  if (show !== "all") conds.push(eq(contactMessages.status, show));
  if (kind) conds.push(eq(contactMessages.kind, kind));
  const [list, counts] = await Promise.all([
    db.select().from(contactMessages).where(conds.length ? sql.join(conds.map((c) => sql`(${c})`), sql` and `) : undefined).orderBy(desc(contactMessages.createdAt)).limit(200),
    db.execute<{ status: string; n: number }>(sql`select status, count(*)::int as n from contact_messages group by status`),
  ]);
  const n = Object.fromEntries(counts.rows.map((r) => [r.status, r.n])) as Record<string, number>;
  const q = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams({ ...(show !== "new" ? { show } : {}), ...(kind ? { kind } : {}) });
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) p.delete(k);
      else p.set(k, v);
    }
    const s = p.toString();
    return `/admin/messages${s ? `?${s}` : ""}`;
  };
  const chip = (href: string, label: string, on: boolean) => (
    <Link key={href + label} href={href} className={`rounded-full border px-3 py-1.5 text-sm ${on ? "border-accent text-accent" : "border-line text-muted"}`}>{label}</Link>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="font-display text-2xl font-bold">বার্তা</h1>
        <Link href="/contact" className="text-sm text-muted underline" target="_blank">ফর্মটা দেখো</Link>
      </div>
      <div className="flex flex-wrap gap-2">
        {chip(q({ show: null }), `নতুন (${toBn(n.new ?? 0)})`, show === "new")}
        {chip(q({ show: "done" }), `শেষ (${toBn(n.done ?? 0)})`, show === "done")}
        {chip(q({ show: "all" }), "সব", show === "all")}
        <span className="mx-1 w-px bg-line" />
        {chip(q({ kind: null }), "সব বিষয়", !kind)}
        {Object.entries(KINDS).map(([k, v]) => chip(q({ kind: k }), v.split(" / ")[0], kind === k))}
      </div>

      {list.length === 0 && <p className="card p-6 text-center text-muted">{show === "new" ? "নতুন কোনো বার্তা নেই" : "কোনো বার্তা নেই"}</p>}
      <ul className="grid gap-3 xl:grid-cols-2">
        {list.map((m) => {
          const isPhone = /^01\d{9}$/.test(m.contact);
          const wa = isPhone ? `https://wa.me/88${m.contact}?text=${encodeURIComponent(`হ্যালো ${m.name}, MatchMind থেকে বলছি।`)}` : null;
          return (
            <li key={m.id} className={`card space-y-3 p-4 ${m.status === "new" ? "border-accent/50" : "opacity-80"}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold">{m.name}{m.company && <span className="text-muted"> · {m.company}</span>}</p>
                  <p className="text-xs text-muted">{bnKickoff(m.createdAt)}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${m.kind === "brand" ? "bg-accent text-bg" : m.kind === "problem" ? "bg-danger/20 text-danger" : "bg-surface-2 text-muted"}`}>
                  {KINDS[m.kind as ContactKind] ?? m.kind}
                </span>
              </div>
              <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{m.message}</p>
              {m.pageUrl && <p className="truncate text-xs text-muted">যে পেজ থেকে: {m.pageUrl}</p>}
              <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3 text-sm">
                <span className="mr-auto select-all font-mono text-muted">{m.contact}</span>
                {wa && <a href={wa} target="_blank" rel="noopener" className="rounded-lg px-3 py-1.5 font-semibold text-white" style={{ background: "#25D366" }}>WhatsApp</a>}
                {isPhone && <a href={`tel:${m.contact}`} className="rounded-lg border border-line px-3 py-1.5">কল</a>}
                {!isPhone && <a href={`mailto:${m.contact}?subject=${encodeURIComponent("MatchMind থেকে উত্তর")}`} className="rounded-lg border border-line px-3 py-1.5">ইমেইল</a>}
                <SmallActionButton
                  label={m.status === "new" ? "শেষ হয়েছে" : "আবার নতুন"}
                  className="rounded-lg border border-line px-3 py-1.5 text-sm text-chalk"
                  onAction={setMessageStatus.bind(null, m.id, m.status === "new" ? "done" : "new")}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
