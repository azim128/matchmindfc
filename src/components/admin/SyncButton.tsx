"use client";
import { useState, useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { syncResultsNow } from "@/app/actions/admin";

export function SyncButton() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        className="btn btn-ghost text-sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await syncResultsNow();
            setMsg(r.ok ? { ok: true, text: r.message ?? "হয়েছে" } : { ok: false, text: r.error ?? "হয়নি" });
          })
        }
      >
        <RefreshCw size={15} className={pending ? "animate-spin" : ""} /> {pending ? "আনছি..." : "এখনই ফলাফল আনো"}
      </button>
      {msg && <p role="status" className={`text-sm ${msg.ok ? "text-win" : "text-danger"}`}>{msg.text}</p>}
    </div>
  );
}
