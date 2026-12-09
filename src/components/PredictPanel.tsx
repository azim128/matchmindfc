"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { Minus, Plus, Lock, Share2 } from "lucide-react";
import { submitGuestPrediction, submitPrediction, type PredictResult } from "@/app/actions/predictions";
import { bn } from "@/lib/bn";
import { toBn } from "@/lib/format";
import { PHONE_RE, normalizePhone } from "@/lib/phone";
import { useClientValue, useNow } from "./useClient";

export type PanelMatch = {
  id: string;
  slug: string;
  kickoffAt: string;
  status: "scheduled" | "live" | "finished" | "postponed";
  homeScore: number | null;
  awayScore: number | null;
  homeName: string;
  awayName: string;
};

export type PanelPrediction = { id: string; homeScore: number; awayScore: number; points: number | null } | null;

function Stepper({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <button type="button" aria-label={`${label} +`} onClick={() => onChange(Math.min(20, value + 1))} className="btn btn-ghost h-12 w-12 !p-0">
        <Plus size={22} />
      </button>
      <span className="w-14 text-center text-5xl font-bold tabular-nums" aria-live="polite">{toBn(value)}</span>
      <button type="button" aria-label={`${label} −`} onClick={() => onChange(Math.max(0, value - 1))} className="btn btn-ghost h-12 w-12 !p-0">
        <Minus size={22} />
      </button>
    </div>
  );
}

function Sheet({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60" onClick={onClose} role="dialog" aria-modal="true">
      <div className="sheet-up w-full max-w-md rounded-t-3xl border-t border-line bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-line" />
        {children}
      </div>
    </div>
  );
}

function Confetti() {
  const colors = ["#22C55E", "#FACC15", "#F8FAFC", "#EF4444"];
  return (
    <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden" aria-hidden>
      {Array.from({ length: 28 }).map((_, i) => (
        <span
          key={i}
          className="absolute top-0 block h-2.5 w-1.5 rounded-sm"
          style={{
            left: `${(i * 37) % 100}%`,
            background: colors[i % colors.length],
            animation: `confetti-fall ${1.2 + (i % 5) * 0.2}s ease-in ${(i % 7) * 0.05}s forwards`,
          }}
        />
      ))}
    </div>
  );
}

export function PredictPanel({
  match,
  prediction,
  player,
  compact = false,
}: {
  match: PanelMatch;
  prediction: PanelPrediction;
  player: { name: string; via: "account" | "guest" } | null;
  compact?: boolean;
}) {
  const router = useRouter();
  const storeKey = `mm_pick_${match.id}`;
  // Restore the score picked before leaving (e.g. to log in) and the guest's name/number on this phone.
  const savedPick = useClientValue(() => sessionStorage.getItem(storeKey), null);
  const savedGuest = useClientValue(() => localStorage.getItem("mm_guest"), null);
  const pick0 = useMemo(() => {
    try {
      return savedPick ? (JSON.parse(savedPick) as { h: number; a: number }) : null;
    } catch {
      return null;
    }
  }, [savedPick]);
  const guest0 = useMemo(() => {
    try {
      return savedGuest ? (JSON.parse(savedGuest) as { name?: string; phone?: string }) : null;
    } catch {
      return null;
    }
  }, [savedGuest]);
  const [pick, setPick] = useState<{ h: number; a: number } | null>(null);
  const home = pick?.h ?? pick0?.h ?? 0;
  const away = pick?.a ?? pick0?.a ?? 0;
  const setHome = (h: number) => setPick({ h, a: away });
  const setAway = (a: number) => setPick({ h: home, a });
  const [nameInput, setName] = useState<string | null>(null);
  const [phoneInput, setPhone] = useState<string | null>(null);
  const name = nameInput ?? guest0?.name ?? "";
  const phone = phoneInput ?? guest0?.phone ?? "";
  const [step, setStep] = useState<"pick" | "guest" | "confirm">("pick");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  const now = useNow();
  const locked = match.status !== "scheduled" || (now !== null && now >= new Date(match.kickoffAt).getTime());

  useEffect(() => {
    if (!pick) return;
    try {
      sessionStorage.setItem(storeKey, JSON.stringify(pick));
    } catch {}
  }, [pick, storeKey]);

  if (prediction) {
    const finished = match.status === "finished" && match.homeScore !== null;
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-2 p-3">
        <div>
          <p className="text-xs text-muted">{bn.predict.yours}</p>
          <p className="text-2xl font-bold">
            {toBn(prediction.homeScore)}-{toBn(prediction.awayScore)}
            {finished && prediction.points !== null && (
              <span className={`ml-2 text-base ${prediction.points > 0 ? "text-accent" : "text-danger"}`}>
                {prediction.points > 0 ? bn.match.points(toBn(prediction.points)) : "০ পয়েন্ট"}
              </span>
            )}
          </p>
        </div>
        <Link href={`/p/${prediction.id}`} className="btn btn-primary">
          <Share2 size={18} /> {bn.share.button}
        </Link>
      </div>
    );
  }

  if (locked) {
    return (
      <p className="flex items-center justify-center gap-2 rounded-xl bg-surface-2 p-3 text-sm text-muted">
        <Lock size={16} /> {match.status === "postponed" ? bn.match.postponed : bn.predict.locked}
      </p>
    );
  }

  const onResult = (r: PredictResult) => {
    if (r.ok) {
      try {
        sessionStorage.removeItem(storeKey);
      } catch {}
      setDone(true);
      setTimeout(() => router.push(`/p/${r.predictionId}?new=1`), 900);
    } else {
      setErr(r.error);
      if (r.code === "duplicate" || r.code === "locked") {
        setStep("pick");
        router.refresh();
      }
      if (r.code === "auth") setStep("guest");
    }
  };

  const submit = () => {
    setErr(null);
    start(async () => {
      try {
        if (player) onResult(await submitPrediction({ matchId: match.id, home, away }));
        else {
          const norm = normalizePhone(phone);
          localStorage.setItem("mm_guest", JSON.stringify({ name: name.trim(), phone: norm ?? phone }));
          onResult(await submitGuestPrediction({ matchId: match.id, home, away, name, phone }));
        }
      } catch {
        setErr(bn.predict.error);
      }
    });
  };

  const guestValid = name.trim().length >= 2 && PHONE_RE.test(normalizePhone(phone) ?? "");

  return (
    <div>
      <div className={`flex items-center justify-center ${compact ? "gap-6" : "gap-10"}`}>
        <Stepper value={home} onChange={setHome} label={match.homeName} />
        <span className="text-3xl text-muted">-</span>
        <Stepper value={away} onChange={setAway} label={match.awayName} />
      </div>
      <button className="btn btn-primary mt-4 w-full text-lg" onClick={() => setStep(player ? "confirm" : "guest")}>
        {bn.predict.cta}
      </button>
      {err && step === "pick" && <p className="mt-2 text-center text-sm text-danger">{err}</p>}

      {step === "guest" && (
        <Sheet onClose={() => setStep("pick")}>
          <h3 className="mb-1 text-lg font-bold">প্রায় হয়ে গেছে!</h3>
          <p className="mb-4 text-sm text-muted">শুধু নাম আর নম্বর দাও, অ্যাকাউন্ট লাগবে না।</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (guestValid) setStep("confirm");
              else setErr(name.trim().length < 2 ? bn.predict.badName : bn.predict.badPhone);
            }}
            className="space-y-3"
          >
            <div>
              <label className="label" htmlFor="g-name">{bn.predict.nameLabel}</label>
              <input id="g-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={40} required />
            </div>
            <div>
              <label className="label" htmlFor="g-phone">{bn.predict.phoneLabel}</label>
              <input id="g-phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="01XXXXXXXXX" required />
              <p className="mt-1 text-xs text-muted">{bn.predict.phoneHint}</p>
            </div>
            {err && <p className="text-sm text-danger">{err}</p>}
            <button className="btn btn-primary w-full" type="submit">{bn.predict.next}</button>
            <Link href={`/login?next=/match/${match.slug}`} className="block text-center text-sm text-muted underline">
              {bn.predict.haveAccount}
            </Link>
          </form>
        </Sheet>
      )}

      {step === "confirm" && (
        <Sheet onClose={() => !pending && setStep("pick")}>
          <p className="text-center text-sm text-muted">{bn.predict.confirmTitle}</p>
          <p className="my-3 text-center text-xl font-semibold">
            {match.homeName} <span className="mx-2 text-5xl font-bold text-primary">{toBn(home)}-{toBn(away)}</span> {match.awayName}
          </p>
          <p className="mb-4 flex items-center justify-center gap-1 text-center text-sm text-accent">
            <Lock size={14} /> {bn.predict.confirmNote}
          </p>
          {err && <p className="mb-2 text-center text-sm text-danger">{err}</p>}
          {done ? (
            <p className="bounce-in text-center text-lg font-bold text-primary">{bn.predict.success}</p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <button className="btn btn-ghost" disabled={pending} onClick={() => setStep("pick")}>{bn.predict.back}</button>
              <button className="btn btn-primary" disabled={pending} onClick={submit}>
                {pending ? "..." : bn.predict.confirm}
              </button>
            </div>
          )}
        </Sheet>
      )}
      {done && <Confetti />}
    </div>
  );
}
