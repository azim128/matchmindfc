"use client";
import { useState, useTransition } from "react";
import { Sparkles } from "lucide-react";
import { draftPreview } from "@/app/actions/admin";

/** Drafts a Bangla match preview with the Neon AI Gateway and saves it on the match. */
export function AiDraftButton({ matchId }: { matchId: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div>
      <button
        type="button"
        className="btn btn-ghost min-h-9 !px-3 text-xs"
        disabled={pending}
        onClick={() => start(async () => {
          const r = await draftPreview(matchId);
          setMsg(r.ok ? r.text ?? "" : r.error ?? "ভুল");
        })}
      >
        <Sparkles size={14} /> {pending ? "লিখছে..." : "AI প্রিভিউ"}
      </button>
      {msg && <p className="mt-1 text-xs text-muted">{msg}</p>}
    </div>
  );
}
