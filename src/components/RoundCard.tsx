"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Lock, Share2, Trophy, Users } from "lucide-react";
import { submitBatch } from "@/app/actions/predictions";
import { bn } from "@/lib/bn";
import { bnKickoff, toBn } from "@/lib/format";
import { PHONE_RE, normalizePhone } from "@/lib/phone";
import { CompactStepper, Confetti, Sheet } from "./PredictPanel";
import { TeamBadge } from "./TeamBadge";
import { useClientValue, useNow } from "./useClient";
import { Countdown } from "./Countdown";

type Team = { nameEn: string; shortName: string; logoUrl: string | null; color: string };

export type RoundMatch = {
  id: string;
  slug: string;
  kickoffAt: string;
  status: "scheduled" | "live" | "finished" | "postponed";
  homeScore: number | null;
  awayScore: number | null;
  home: Team;
  away: Team;
  prediction: { homeScore: number; awayScore: number; points: number | null } | null;
};

export type RoundCardProps = {
  round: { id: string; slug: string; titleBn: string; subtitleBn: string | null; competitionBn: string | null; prize?: { titleBn: string; sponsorName: string | null; leader: { name: string; points: number } | null } | null };
  matches: RoundMatch[];
  player: { id: string; name: string } | null;
  playerCount: number;
  featured?: boolean;
  /** Link the title to the batch page (off on the batch page itself). */
  linkTitle?: boolean;
};

type Pick = { h: number; a: number };

/**
 * A batch ticket: the batch title on top, one row per match with its own score picker,
 * and one button that submits every open match together.
 */
export function RoundCard({ round, matches, player, playerCount, featured = false, linkTitle = true }: RoundCardProps) {
  const router = useRouter();
  const now = useNow();
  const isOpen = (m: RoundMatch) => m.status === "scheduled" && (now === null || now < new Date(m.kickoffAt).getTime());
  const open = matches.filter((m) => !m.prediction && isOpen(m));
  const predicted = matches.filter((m) => m.prediction).length;
  const totalPoints = matches.reduce((s, m) => s + (m.prediction?.points ?? 0), 0);
  const anyFinished = matches.some((m) => m.prediction && m.status === "finished");
  const allDone = matches.length > 0 && matches.every((m) => m.status === "finished" || m.status === "postponed");
  // The first open match to lock decides the batch timer.
  const nextLock = matches
    .filter((m) => isOpen(m))
    .map((m) => m.kickoffAt)
    .sort()[0];

  const [picks, setPicks] = useState<Record<string, Pick>>({});
  const pickOf = (id: string) => picks[id] ?? { h: 0, a: 0 };
  const setPick = (id: string, p: Pick) => setPicks((s) => ({ ...s, [id]: p }));

  const savedGuest = useClientValue(() => localStorage.getItem("mm_guest"), null);
  const guest0 = useMemo(() => {
    try {
      return savedGuest ? (JSON.parse(savedGuest) as { name?: string; phone?: string }) : null;
    } catch {
      return null;
    }
  }, [savedGuest]);
  const [nameInput, setName] = useState<string | null>(null);
  const [phoneInput, setPhone] = useState<string | null>(null);
  const name = nameInput ?? guest0?.name ?? "";
  const phone = phoneInput ?? guest0?.phone ?? "";

  const [step, setStep] = useState<"pick" | "guest" | "confirm">("pick");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);

  const submit = () => {
    setErr(null);
    start(async () => {
      try {
        if (!player) localStorage.setItem("mm_guest", JSON.stringify({ name: name.trim(), phone: normalizePhone(phone) ?? phone }));
        const r = await submitBatch({
          roundId: round.id,
          picks: open.map((m) => ({ matchId: m.id, home: pickOf(m.id).h, away: pickOf(m.id).a })),
          ...(player ? {} : { name, phone }),
        });
        if (!r.ok) {
          setErr(r.error);
          if (r.code === "auth") setStep("guest");
          return;
        }
        setDone(true);
        setTimeout(() => router.push(`/r/${round.slug}/s/${r.playerId}?new=1`), 900);
      } catch {
        setErr(bn.predict.error);
      }
    });
  };

  const guestValid = name.trim().length >= 2 && PHONE_RE.test(normalizePhone(phone) ?? "");

  return (
    <article className={`ticket ${featured ? "shadow-[0_24px_60px_-20px_rgba(0,0,0,.6)]" : ""}`}>
      <header className={`rounded-t-[17px] px-4 pb-3.5 pt-4 ${featured ? "pitch-lines" : ""}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {round.competitionBn && <p className="text-[13px] font-semibold text-muted">{round.competitionBn}</p>}
            {linkTitle ? (
              <Link href={`/r/${round.slug}`} className="block font-display text-[26px] font-extrabold leading-tight hover:text-accent">
                {round.titleBn}
              </Link>
            ) : (
              <h1 className="font-display text-[28px] font-extrabold leading-tight">{round.titleBn}</h1>
            )}
            {round.subtitleBn && <p className="mt-0.5 text-sm text-muted">{round.subtitleBn}</p>}
          </div>
          <span className="shrink-0 rounded-full border border-line bg-bg/40 px-2.5 py-1 text-xs font-semibold text-chalk">
            {toBn(matches.length)}টা ম্যাচ
          </span>
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
          <Users size={13} /> {toBn(playerCount)} জন খেলছে
        </p>
        {round.prize && (
          <div className="mt-2 rounded-xl bg-accent/15 px-3 py-2 text-sm">
            <p className="flex items-start gap-2">
              <Trophy size={16} className="mt-0.5 shrink-0 text-accent" />
              {allDone && round.prize.leader ? (
                <span>
                  বিজয়ী <b>{round.prize.leader.name}</b> ({toBn(round.prize.leader.points)} পয়েন্ট), পাচ্ছে <b className="text-accent">{round.prize.titleBn}</b> 🎉
                </span>
              ) : (
                <span>
                  এই ব্যাচে সবচেয়ে বেশি পয়েন্ট পেলে পাবে <b className="text-accent">{round.prize.titleBn}</b>
                  {round.prize.sponsorName && <span className="text-muted"> · স্পনসর: {round.prize.sponsorName}</span>}
                </span>
              )}
            </p>
            {!allDone && round.prize.leader && (
              <p className="mt-1 pl-6 text-xs text-muted">
                এখন এগিয়ে: <b className="text-chalk">{round.prize.leader.name}</b> ({toBn(round.prize.leader.points)} পয়েন্ট)
              </p>
            )}
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 pl-6 text-xs">
              <Link href={`/w/r-${round.slug}`} className="font-semibold text-accent underline underline-offset-4">
                {allDone ? "সেরা ৩ দেখো" : "র‍্যাংকিং দেখো"}
              </Link>
              <details className="text-muted">
                <summary className="cursor-pointer select-none">কীভাবে জিতবে?</summary>
                <p className="mt-1 leading-relaxed">
                  এই ব্যাচের সব ম্যাচ শেষ হলে যার মোট পয়েন্ট সবচেয়ে বেশি, সে পুরস্কার পাবে। পয়েন্ট সমান হলে যার একদম সঠিক স্কোর বেশি, তারপর যে বেশি ম্যাচ খেলেছে, তারপর যে আগে যোগ দিয়েছে। পুরস্কার পাঠাতে তোমার দেওয়া ফোন নম্বরে যোগাযোগ করা হবে, তাই সঠিক নম্বর দিও।
                </p>
              </details>
            </div>
          </div>
        )}
        {nextLock && <Countdown kickoff={nextLock} big className="mt-3 rounded-xl border border-line bg-bg/40 py-2" />}
      </header>

      <div className="ticket-tear" aria-hidden="true" />

      <div className="ticket-stub px-4 pb-4 pt-1">
        <ul className="divide-y divide-line/60">
          {matches.map((m) => {
            const p = pickOf(m.id);
            const finished = m.status === "finished" && m.homeScore !== null;
            return (
              <li key={m.id} className="py-3.5">
                <Link href={`/match/${m.slug}`} className="flex items-center gap-2">
                  <TeamBadge team={m.home} size={34} />
                  <span className="min-w-0 truncate font-semibold">{m.home.nameEn}</span>
                  <span className="shrink-0 text-xs text-muted">বনাম</span>
                  <span className="min-w-0 truncate font-semibold">{m.away.nameEn}</span>
                  <TeamBadge team={m.away} size={34} />
                </Link>
                <p className="mb-2.5 mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                  {finished ? (
                    "ম্যাচ শেষ"
                  ) : m.status === "live" ? (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" /> লাইভ
                      {m.homeScore !== null && ` ${toBn(m.homeScore)}-${toBn(m.awayScore ?? 0)}`}
                    </span>
                  ) : (
                    <>
                      <span>{bnKickoff(new Date(m.kickoffAt))}</span>
                      {isOpen(m) && <Countdown kickoff={m.kickoffAt} />}
                    </>
                  )}
                </p>

                {m.prediction ? (
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-muted">তোমার স্কোর</span>
                    <span className="scoreboard px-2 py-0.5 text-lg leading-none">
                      {toBn(m.prediction.homeScore)}-{toBn(m.prediction.awayScore)}
                    </span>
                    {finished ? (
                      <>
                        <span className="text-muted">আসল {toBn(m.homeScore)}-{toBn(m.awayScore)}</span>
                        <span className={`ml-auto font-display text-lg font-bold ${m.prediction.points ? "text-accent" : "text-danger"}`}>
                          {m.prediction.points ? `+${toBn(m.prediction.points)}` : "০"}
                        </span>
                      </>
                    ) : (
                      <span className="ml-auto flex items-center gap-1 text-xs font-semibold text-win">
                        <Lock size={12} /> লক করা
                      </span>
                    )}
                  </div>
                ) : isOpen(m) ? (
                  <div className="flex items-center justify-between gap-1">
                    <CompactStepper value={p.h} onChange={(h) => setPick(m.id, { ...p, h })} label={m.home.nameEn} />
                    <span className="font-display text-2xl font-bold text-line">:</span>
                    <CompactStepper value={p.a} onChange={(a) => setPick(m.id, { ...p, a })} label={m.away.nameEn} />
                  </div>
                ) : (
                  <p className="flex items-center gap-1.5 text-sm text-muted">
                    <Lock size={14} />
                    {finished
                      ? `ম্যাচ শেষ, আসল ফল ${toBn(m.homeScore)}-${toBn(m.awayScore)}। এটায় তুমি প্রেডিক্ট করোনি।`
                      : m.status === "postponed"
                        ? bn.match.postponed
                        : bn.predict.locked}
                  </p>
                )}
              </li>
            );
          })}
        </ul>

        {open.length > 0 ? (
          <>
            <button className="btn btn-primary mt-2 w-full font-display text-lg" onClick={() => setStep(player ? "confirm" : "guest")}>
              {open.length > 1 ? `${toBn(open.length)}টা প্রেডিকশন একসাথে দাও` : bn.predict.cta}
            </button>
            {err && step === "pick" && <p className="mt-2 text-center text-sm text-danger">{err}</p>}
          </>
        ) : predicted > 0 ? (
          <div className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-line bg-bg/40 px-3 py-2.5">
            <span className="text-sm">
              {anyFinished ? (
                <>
                  এই ব্যাচে তোমার <b className="font-display text-lg text-accent">{toBn(totalPoints)}</b> পয়েন্ট
                </>
              ) : (
                "সব প্রেডিকশন দেওয়া হয়ে গেছে"
              )}
            </span>
            {player && (
              <Link href={`/r/${round.slug}/s/${player.id}`} className="btn btn-ghost min-h-10 !px-3 text-sm">
                <Share2 size={15} /> {bn.share.button}
              </Link>
            )}
          </div>
        ) : null}
      </div>

      {step === "guest" && (
        <Sheet onClose={() => setStep("pick")}>
          <h3 className="mb-1 font-display text-2xl font-bold">প্রায় হয়ে গেছে!</h3>
          <p className="mb-4 text-sm text-muted">শুধু নাম আর নম্বর দাও, অ্যাকাউন্ট লাগবে না।</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (guestValid) {
                setErr(null);
                setStep("confirm");
              } else setErr(name.trim().length < 2 ? bn.predict.badName : bn.predict.badPhone);
            }}
            className="space-y-3"
          >
            <div>
              <label className="label" htmlFor={`rg-name-${round.id}`}>{bn.predict.nameLabel}</label>
              <input id={`rg-name-${round.id}`} className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={40} required />
            </div>
            <div>
              <label className="label" htmlFor={`rg-phone-${round.id}`}>{bn.predict.phoneLabel}</label>
              <input id={`rg-phone-${round.id}`} className="input" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="01XXXXXXXXX" required />
              <p className="mt-1 text-xs text-muted">{bn.predict.phoneHint}</p>
            </div>
            {err && <p className="text-sm text-danger">{err}</p>}
            <button className="btn btn-primary w-full" type="submit">{bn.predict.next}</button>
            <Link href={`/login?next=/r/${round.slug}`} className="block text-center text-sm text-muted underline">{bn.predict.haveAccount}</Link>
          </form>
        </Sheet>
      )}

      {step === "confirm" && (
        <Sheet onClose={() => !pending && setStep("pick")}>
          <p className="text-center text-sm text-muted">{round.titleBn}</p>
          <h3 className="mb-3 text-center font-display text-2xl font-bold">তোমার প্রেডিকশন</h3>
          <ul className="mb-3 space-y-2">
            {open.map((m) => (
              <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
                <span className="truncate text-right font-semibold">{m.home.nameEn}</span>
                <span className="scoreboard px-3 py-1 text-2xl leading-none">
                  {toBn(pickOf(m.id).h)}-{toBn(pickOf(m.id).a)}
                </span>
                <span className="truncate font-semibold">{m.away.nameEn}</span>
              </li>
            ))}
          </ul>
          <p className="mb-4 flex items-center justify-center gap-1 text-center text-sm text-accent">
            <Lock size={14} /> {bn.predict.confirmNote}
          </p>
          {err && <p className="mb-2 text-center text-sm text-danger">{err}</p>}
          {done ? (
            <p className="stamp-in mx-auto w-fit rounded-lg border-2 border-win px-4 py-1 text-center font-display text-xl font-bold text-win">{bn.predict.success}</p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <button className="btn btn-ghost" disabled={pending} onClick={() => setStep("pick")}>{bn.predict.back}</button>
              <button className="btn btn-primary" disabled={pending} onClick={submit}>{pending ? "..." : bn.predict.confirm}</button>
            </div>
          )}
        </Sheet>
      )}
      {done && <Confetti />}
    </article>
  );
}
