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

export function CompactStepper({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const btn = "flex h-11 w-10 items-center justify-center rounded-xl border border-line bg-surface-2 text-chalk active:scale-95 disabled:opacity-35";
  return (
    <div className="flex items-center gap-1.5">
      <button type="button" aria-label={`${label} −`} onClick={() => onChange(Math.max(0, value - 1))} disabled={value === 0} className={btn}>
        <Minus size={18} strokeWidth={2.6} />
      </button>
      <span className="scoreboard flex h-12 w-11 items-center justify-center text-[30px] leading-none" aria-live="polite">
        {toBn(value)}
      </span>
      <button type="button" aria-label={`${label} +`} onClick={() => onChange(Math.min(20, value + 1))} className={btn}>
        <Plus size={18} strokeWidth={2.6} />
      </button>
    </div>
  );
}

function Stepper({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        aria-label={`${label} +`}
        onClick={() => onChange(Math.min(20, value + 1))}
        className="flex h-12 w-16 items-center justify-center rounded-xl border border-line bg-surface-2 text-chalk active:scale-95"
      >
        <Plus size={22} strokeWidth={2.6} />
      </button>
      <span className="scoreboard flex h-[76px] w-16 items-center justify-center text-[52px] leading-none" aria-live="polite">
        {toBn(value)}
      </span>
      <button
        type="button"
        aria-label={`${label} −`}
        onClick={() => onChange(Math.max(0, value - 1))}
        disabled={value === 0}
        className="flex h-12 w-16 items-center justify-center rounded-xl border border-line bg-surface-2 text-chalk active:scale-95 disabled:opacity-35"
      >
        <Minus size={22} strokeWidth={2.6} />
      </button>
    </div>
  );
}

export function Sheet({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    // Keep the page behind still while the sheet is open.
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-[2px]" onClick={onClose} role="dialog" aria-modal="true">
      <div className="sheet-up max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-[28px] border-t border-line bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-[0_-20px_60px_rgba(0,0,0,.5)]" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-line" />
        {children}
      </div>
    </div>
  );
}

export function Confetti() {
  const colors = ["#f0444a", "#ffd447", "#eef5ef", "#6fe3a5"];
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
    const pts = prediction.points ?? 0;
    return (
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="scoreboard px-3 py-1.5 text-3xl leading-none">
            {toBn(prediction.homeScore)}-{toBn(prediction.awayScore)}
          </span>
          <div className="leading-tight">
            <p className="text-sm text-muted">{bn.predict.yours}</p>
            {finished ? (
              <p className={`font-display text-lg font-bold ${pts > 0 ? "text-accent" : "text-danger"}`}>
                {pts > 0 ? bn.match.points(toBn(pts)) : "এবার মেলেনি"}
              </p>
            ) : (
              <p className="flex items-center gap-1 text-sm font-semibold text-win">
                <Lock size={13} /> লক করা
              </p>
            )}
          </div>
        </div>
        <Link href={`/p/${prediction.id}`} className="btn btn-ghost min-h-11 !px-4 text-sm">
          <Share2 size={16} /> {bn.share.button}
        </Link>
      </div>
    );
  }

  if (locked) {
    return (
      <p className="flex items-center justify-center gap-2 py-1 text-sm text-muted">
        <Lock size={15} />{" "}
        {match.status === "postponed" ? bn.match.postponed : match.status === "finished" ? "ম্যাচ শেষ। এই ম্যাচে তুমি প্রেডিক্ট করোনি।" : bn.predict.locked}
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
      {compact ? (
        <div className="flex items-center justify-between gap-1">
          <CompactStepper value={home} onChange={setHome} label={match.homeName} />
          <span className="font-display text-2xl font-bold text-line">:</span>
          <CompactStepper value={away} onChange={setAway} label={match.awayName} />
        </div>
      ) : (
        <div className="flex items-center justify-center gap-8">
          <Stepper value={home} onChange={setHome} label={match.homeName} />
          <span className="font-display text-4xl font-bold text-line">:</span>
          <Stepper value={away} onChange={setAway} label={match.awayName} />
        </div>
      )}
      <button
        className={`btn btn-primary w-full font-display ${compact ? "mt-3.5 text-lg" : "mt-5 text-xl"}`}
        onClick={() => setStep(player ? "confirm" : "guest")}
      >
        {bn.predict.cta}
      </button>
      {err && step === "pick" && <p className="mt-2 text-center text-sm text-danger">{err}</p>}

      {step === "guest" && (
        <Sheet onClose={() => setStep("pick")}>
          <h3 className="mb-1 font-display text-2xl font-bold">প্রায় হয়ে গেছে!</h3>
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
          <div className="my-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            <span className="text-right font-display text-lg font-bold leading-tight">{match.homeName}</span>
            <span className="scoreboard px-4 py-2 text-5xl leading-none">{toBn(home)}-{toBn(away)}</span>
            <span className="font-display text-lg font-bold leading-tight">{match.awayName}</span>
          </div>
          <p className="mb-4 flex items-center justify-center gap-1 text-center text-sm text-accent">
            <Lock size={14} /> {bn.predict.confirmNote}
          </p>
          {err && <p className="mb-2 text-center text-sm text-danger">{err}</p>}
          {done ? (
            <p className="stamp-in mx-auto w-fit rounded-lg border-2 border-win px-4 py-1 text-center font-display text-xl font-bold text-win">{bn.predict.success}</p>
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
