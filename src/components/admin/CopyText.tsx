"use client";
import { useState } from "react";
import { Copy } from "lucide-react";

/** A read-only text box with a copy button (for the Facebook caption). */
export function CopyText({ value, rows = 10 }: { value: string; rows?: number }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      window.prompt("কপি করো", value);
      return;
    }
    setDone(true);
    setTimeout(() => setDone(false), 2000);
  };
  return (
    <div className="space-y-2">
      <textarea readOnly value={value} rows={rows} className="input w-full font-[inherit] text-sm leading-relaxed" onFocus={(e) => e.currentTarget.select()} />
      <button type="button" onClick={copy} className="btn btn-ghost text-sm">
        <Copy size={15} /> {done ? "কপি হয়েছে" : "ক্যাপশন কপি করো"}
      </button>
    </div>
  );
}
