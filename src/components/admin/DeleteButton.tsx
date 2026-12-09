"use client";
import { useTransition } from "react";

export function SmallActionButton({ onAction, label, className = "text-danger" }: { onAction: () => Promise<unknown>; label: string; className?: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} className={`text-xs ${className}`} onClick={() => start(async () => { await onAction(); })}>
      {pending ? "..." : label}
    </button>
  );
}
