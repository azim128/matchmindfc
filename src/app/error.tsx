"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Friendly error screen. The reference code matches the server log entry for this error. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="ticket px-5 py-8 text-center">
      <h1 className="font-display text-[26px] font-extrabold leading-tight">পেজটা লোড হয়নি</h1>
      <p className="mt-2 text-muted">আবার চেষ্টা করো। বারবার হলে নিচের কোডসহ MatchMind পেজে জানাও।</p>
      {error.digest && <p className="mt-3 font-display text-sm text-accent">কোড: {error.digest}</p>}
      <div className="mt-5 grid grid-cols-2 gap-2">
        <button onClick={reset} className="btn btn-primary">আবার চেষ্টা করো</button>
        <Link href="/" className="btn btn-ghost">হোমে যাও</Link>
      </div>
    </div>
  );
}
