import Link from "next/link";
import { bn } from "@/lib/bn";
import { bnKickoff, toBn } from "@/lib/format";
import type { MatchView } from "@/lib/queries";
import { TeamBadge } from "./TeamBadge";

type Item = { id: string; homeScore: number; awayScore: number; points: number | null; match: MatchView };

/** Each prediction as a small ticket: match on the left, the stub with the result on the right. */
export function PredictionList({ items, showShare }: { items: Item[]; showShare?: boolean }) {
  return (
    <ul className="space-y-3">
      {items.map((p) => {
        const m = p.match;
        const finished = m.status === "finished" && m.homeScore !== null;
        const pts = p.points ?? 0;
        return (
          <li key={p.id} className="flex overflow-hidden rounded-2xl border border-line bg-surface">
            <Link href={`/match/${m.slug}`} className="min-w-0 flex-1 px-4 py-3">
              <p className="text-xs text-muted">{m.competition.nameBn}, {bnKickoff(m.kickoffAt)}</p>
              <div className="mt-2 flex min-w-0 items-center gap-2 font-semibold">
                <TeamBadge team={m.home} size={22} />
                <span className="min-w-0 truncate">{m.home.nameEn}</span>
                <span className="shrink-0 text-muted">বনাম</span>
                <span className="min-w-0 truncate">{m.away.nameEn}</span>
                <TeamBadge team={m.away} size={22} />
              </div>
              <p className="mt-2 flex items-center gap-2 text-sm">
                <span className="text-muted">তোমার স্কোর</span>
                <span className="scoreboard px-2 py-0.5 text-base leading-none">{toBn(p.homeScore)}-{toBn(p.awayScore)}</span>
                {finished && (
                  <>
                    <span className="text-muted">আসল</span>
                    <span className="font-display font-bold">{toBn(m.homeScore)}-{toBn(m.awayScore)}</span>
                  </>
                )}
              </p>
            </Link>
            <div className="flex w-24 shrink-0 flex-col items-center justify-center gap-1 border-l-2 border-dashed border-line bg-[#0a2d1f] px-2 text-center">
              {finished ? (
                <>
                  <span className={`font-display text-3xl font-extrabold leading-none ${pts > 0 ? "text-accent" : "text-danger"}`}>{pts > 0 ? `+${toBn(pts)}` : "০"}</span>
                  <span className="text-xs text-muted">পয়েন্ট</span>
                </>
              ) : (
                <span className="text-xs leading-snug text-muted">{bn.me.pending}</span>
              )}
              {showShare && (
                <Link href={`/p/${p.id}`} className="mt-1 text-xs font-semibold text-chalk underline decoration-line underline-offset-4">
                  শেয়ার
                </Link>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
