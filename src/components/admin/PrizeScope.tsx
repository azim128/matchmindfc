"use client";
import { useState } from "react";

type Opt = { value: string; label: string };

/** Prize type picker: a batch prize picks a batch, a weekly prize a week, a monthly prize a month. */
export function PrizeScope({
  type,
  roundId,
  periodStart,
  rounds,
  weeks,
  months,
}: {
  type: "week" | "month" | "round";
  roundId: string | null;
  periodStart: string | null;
  rounds: Opt[];
  weeks: Opt[];
  months: Opt[];
}) {
  const [t, setT] = useState(type);
  const sel = "input";
  return (
    <div className="grid grid-cols-2 gap-2">
      <label className="block space-y-1">
        <span className="text-sm text-muted">ধরন</span>
        <select name="periodType" className={sel} value={t} onChange={(e) => setT(e.target.value as typeof t)}>
          <option value="round">ব্যাচ</option>
          <option value="week">সাপ্তাহিক</option>
          <option value="month">মাসিক</option>
        </select>
      </label>
      <label className="block space-y-1">
        <span className="text-sm text-muted">{t === "round" ? "কোন ব্যাচ" : t === "week" ? "কোন সপ্তাহ" : "কোন মাস"}</span>
        {t === "round" ? (
          <select key="r" name="roundId" className={sel} defaultValue={roundId ?? rounds[0]?.value ?? ""} required>
            {rounds.length === 0 && <option value="">আগে একটা ব্যাচ বানাও</option>}
            {rounds.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ) : t === "week" ? (
          <select key="w" name="periodStart" className={sel} defaultValue={weeks.find((o) => o.value === periodStart)?.value ?? weeks[1]?.value}>
            {weeks.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ) : (
          <select key="m" name="periodStart" className={sel} defaultValue={months.find((o) => o.value === periodStart)?.value ?? months[0]?.value}>
            {months.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        )}
      </label>
    </div>
  );
}
