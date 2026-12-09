import Link from "next/link";
import { bn } from "@/lib/bn";
import { bnKickoff, toBn } from "@/lib/format";
import type { MatchView } from "@/lib/queries";

type Item = { id: string; homeScore: number; awayScore: number; points: number | null; match: MatchView };

export function PredictionList({ items, showShare }: { items: Item[]; showShare?: boolean }) {
  return (
    <ul className="space-y-2">
      {items.map((p) => {
        const finished = p.match.status === "finished" && p.match.homeScore !== null;
        return (
          <li key={p.id} className="card flex items-center gap-3 p-3">
            <Link href={`/match/${p.match.slug}`} className="flex-1">
              <p className="text-xs text-muted">{p.match.competition.nameBn} · {bnKickoff(p.match.kickoffAt)}</p>
              <p className="font-semibold">
                {p.match.home.nameEn} <span className="text-primary">{toBn(p.homeScore)}-{toBn(p.awayScore)}</span> {p.match.away.nameEn}
              </p>
              {finished && <p className="text-xs text-muted">আসল ফল {toBn(p.match.homeScore)}-{toBn(p.match.awayScore)}</p>}
            </Link>
            <div className="text-right">
              {finished ? (
                <span className={`text-lg font-bold ${p.points ? "text-accent" : "text-danger"}`}>{p.points ? `+${toBn(p.points)}` : "০"}</span>
              ) : (
                <span className="text-xs text-muted">{bn.me.pending}</span>
              )}
              {showShare && <Link href={`/p/${p.id}`} className="block text-xs text-primary">শেয়ার</Link>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
