"use client";
import { useActionState, useEffect, useRef } from "react";

type R = { ok: boolean; error?: string | null; message?: string } | null;

export function ActionForm({
  action,
  children,
  submit = "সেভ করো",
  className = "card space-y-3 p-4",
  resetOnSuccess = false,
}: {
  action: (prev: R, f: FormData) => Promise<R>;
  children: React.ReactNode;
  submit?: string;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, act, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form ref={ref} action={act} className={className}>
      {children}
      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      {state?.ok && state.message && <p className="text-sm text-primary">{state.message}</p>}
      <button className="btn btn-primary w-full" disabled={pending}>{pending ? "..." : submit}</button>
    </form>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}
