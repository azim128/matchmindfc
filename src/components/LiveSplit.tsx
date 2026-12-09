"use client";

import { useCallback, useState } from "react";
import { createRealtimeClient, type SealedLiveQuery } from "@neon/realtime/client";
import { RealtimeProvider, useLiveQuery } from "@neon/realtime-react";
import { bn } from "@/lib/bn";
import { toBn } from "@/lib/format";

export type SplitRow = { match_id: string; total: number; home_win: number; draw: number; away_win: number };

function Bars({ row, homeName, awayName, live }: { row: SplitRow | null; homeName: string; awayName: string; live: boolean }) {
  const total = row?.total ?? 0;
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  const items = [
    { label: `${homeName} ${bn.match.homeWin}`, v: pct(row?.home_win ?? 0), c: "bg-accent" },
    { label: bn.match.draw, v: pct(row?.draw ?? 0), c: "bg-muted/70" },
    { label: `${awayName} ${bn.match.awayWin}`, v: pct(row?.away_win ?? 0), c: "bg-primary" },
  ];
  return (
    <div className="card p-4">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-display text-xl font-bold">{bn.match.split}</h2>
        <span className="flex items-center gap-1.5 text-sm text-muted">
          {live && <span className="h-2 w-2 animate-pulse rounded-full bg-win" aria-label="live" />}
          {bn.match.predictedBy(toBn(total))}
        </span>
      </div>
      <div className="space-y-2">
        {items.map((it) => (
          <div key={it.label}>
            <div className="mb-0.5 flex justify-between text-sm">
              <span>{it.label}</span>
              <span className="font-display text-lg font-bold">{toBn(it.v)}%</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-bg/70">
              <div className={`h-full ${it.c} transition-all duration-500`} style={{ width: `${it.v}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function LiveBars({ sealed, initial, matchId, homeName, awayName }: { sealed: SealedLiveQuery<SplitRow>; initial: SplitRow | null; matchId: string; homeName: string; awayName: string }) {
  const refreshQuery = useCallback(async () => {
    const r = await fetch("/api/realtime/split", { method: "POST", body: JSON.stringify({ matchId }), headers: { "content-type": "application/json" } });
    if (!r.ok) throw new Error("renew failed");
    return (await r.json()) as SealedLiveQuery<SplitRow>;
  }, [matchId]);
  const { data, status } = useLiveQuery(sealed, { initialData: initial ? [initial] : [], refreshQuery });
  const row = data?.[0] ?? initial;
  return <Bars row={row ?? null} homeName={homeName} awayName={awayName} live={status === "live"} />;
}

/** Prediction split that updates live through Neon Realtime; falls back to the server-rendered numbers. */
export function LiveSplit(props: { sealed: SealedLiveQuery<SplitRow> | null; url: string | null; initial: SplitRow | null; matchId: string; homeName: string; awayName: string }) {
  const [client] = useState(() => (props.sealed && props.url ? createRealtimeClient({ url: props.url }) : null));
  if (!client || !props.sealed) return <Bars row={props.initial} homeName={props.homeName} awayName={props.awayName} live={false} />;
  return (
    <RealtimeProvider client={client}>
      <LiveBars sealed={props.sealed} initial={props.initial} matchId={props.matchId} homeName={props.homeName} awayName={props.awayName} />
    </RealtimeProvider>
  );
}
