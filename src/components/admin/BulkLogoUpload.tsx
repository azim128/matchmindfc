"use client";

import { useRef, useState, useTransition } from "react";
import { Upload } from "lucide-react";
import { bulkTeamLogos } from "@/app/actions/admin";

/** Shrink to a 256px PNG in the browser so many logos fit in one upload. */
async function shrink(file: File): Promise<File> {
  if (file.type === "image/svg+xml") return file;
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 256 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob>((ok, bad) => c.toBlob((b) => (b ? ok(b) : bad(new Error("encode"))), "image/png"));
  return new File([blob], file.name.replace(/\.[^.]+$/, ".png"), { type: "image/png" });
}

export function BulkLogoUpload() {
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ matched: string[]; unmatched: string[]; error?: string | null } | null>(null);

  function upload(list: FileList | null) {
    if (!list?.length) return;
    const files = [...list].filter((f) => /^image\/(png|jpeg|webp|svg\+xml)$/.test(f.type));
    start(async () => {
      const matched: string[] = [], unmatched: string[] = [];
      let error: string | null = null;
      // Small batches keep each request well under the upload size limit.
      for (let i = 0; i < files.length; i += 8) {
        const fd = new FormData();
        for (const f of await Promise.all(files.slice(i, i + 8).map(shrink))) fd.append("logos", f);
        const r = await bulkTeamLogos(null, fd);
        matched.push(...(r.matched ?? []));
        unmatched.push(...(r.unmatched ?? []));
        if (!r.ok && !r.unmatched?.length) error = r.error ?? null;
      }
      setResult({ matched, unmatched, error });
      if (input.current) input.current.value = "";
    });
  }

  return (
    <div className="card space-y-3 p-4">
      <div>
        <p className="font-semibold">একসাথে অনেক লোগো</p>
        <p className="text-sm text-muted">
          ফাইলের নাম দলের নামে রাখো, যেমন <code>arsenal.png</code>, <code>real-madrid.png</code> বা ছোট নাম <code>ARS.png</code>। সব একসাথে বাছো, প্রতিটা নিজের দলে বসে যাবে।
        </p>
      </div>
      <button type="button" className="btn btn-ghost w-full gap-2" disabled={pending} onClick={() => input.current?.click()}>
        <Upload size={18} /> {pending ? "আপলোড হচ্ছে..." : "লোগো ফাইলগুলো বাছো"}
      </button>
      <input ref={input} type="file" multiple accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={(e) => upload(e.target.files)} />
      {result && (
        <div className="space-y-1 text-sm">
          {result.matched.length > 0 && <p className="text-win" role="status">✓ {result.matched.length}টা লোগো বসেছে</p>}
          {result.unmatched.length > 0 && (
            <p className="text-danger">মেলেনি: {result.unmatched.join(", ")}। নাম ঠিক করে আবার দাও, বা দলে ক্লিক করে আলাদা করে বসাও।</p>
          )}
          {result.error && <p className="text-danger">{result.error}</p>}
        </div>
      )}
    </div>
  );
}
