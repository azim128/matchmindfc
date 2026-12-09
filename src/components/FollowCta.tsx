"use client";
import { useState } from "react";
import { useClientValue } from "./useClient";
import { X } from "lucide-react";
import { bn, SOCIAL } from "@/lib/bn";

/** Shown once after a first prediction; never again after it's closed. */
export function FollowCta() {
  const closedBefore = useClientValue(() => Boolean(localStorage.getItem("mm_follow_closed")), true);
  const [closed, setClosed] = useState(false);
  if (closedBefore || closed) return null;
  const close = () => {
    localStorage.setItem("mm_follow_closed", "1");
    setClosed(true);
  };
  return (
    <div className="card relative p-4">
      <button onClick={close} aria-label="বন্ধ করো" className="absolute right-2 top-2 p-2 text-muted"><X size={18} /></button>
      <p className="mb-3 pr-6 font-semibold">{bn.follow.title}</p>
      <div className="grid grid-cols-2 gap-2">
        <a href={SOCIAL.youtube} target="_blank" rel="noopener" onClick={close} className="btn text-white" style={{ background: "#FF0000" }}>{bn.follow.youtube}</a>
        <a href={SOCIAL.facebook} target="_blank" rel="noopener" onClick={close} className="btn text-white" style={{ background: "#1877F2" }}>{bn.follow.facebook}</a>
      </div>
    </div>
  );
}
