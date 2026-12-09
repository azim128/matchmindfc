"use client";
/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";

const MAX_SIDE = 512;

/** Resize a picked image to at most 512px and re-encode as PNG, so uploads stay small and work in share images. SVG is kept as-is. */
async function prepare(file: File): Promise<File> {
  if (file.type === "image/svg+xml") return file;
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((ok, bad) => canvas.toBlob((b) => (b ? ok(b) : bad(new Error("encode"))), "image/png"));
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".png", { type: "image/png" });
}

/**
 * Logo / image field for admin forms: shows the current image, accepts click or drag-and-drop,
 * previews before saving, and can remove the current image (sends `<name>Remove=1`).
 */
export function ImageInput({ name, label, current, shape = "square" }: { name: string; label: string; current?: string | null; shape?: "square" | "wide" }) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(current ?? null);
  const [removed, setRemoved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  async function take(file: File | undefined) {
    setErr(null);
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|svg\+xml|gif)$/.test(file.type)) return setErr("শুধু PNG, JPG, WEBP বা SVG ছবি");
    setBusy(true);
    try {
      const ready = await prepare(file);
      if (ready.size > 2 * 1024 * 1024) throw new Error("ছবি সর্বোচ্চ ২ MB");
      const dt = new DataTransfer();
      dt.items.add(ready);
      input.current!.files = dt.files;
      setPreview(URL.createObjectURL(ready));
      setRemoved(false);
    } catch (e) {
      setErr((e as Error).message === "ছবি সর্বোচ্চ ২ MB" ? "ছবি সর্বোচ্চ ২ MB" : "ছবিটা পড়া গেল না, অন্য ফাইল দাও");
      if (input.current) input.current.value = "";
    } finally {
      setBusy(false);
    }
  }

  const box = shape === "wide" ? "h-20 w-36" : "h-20 w-20";
  return (
    <div>
      <span className="label">{label}</span>
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); take(e.dataTransfer.files[0]); }}
        className={`flex items-center gap-4 rounded-xl border border-dashed p-3 ${drag ? "border-accent bg-surface-2" : "border-line"}`}
      >
        <div className={`${box} flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-chalk/95 p-1.5`}>
          {preview && !removed ? <img src={preview} alt="" className="h-full w-full object-contain" /> : <ImagePlus className="text-bg/40" size={28} />}
        </div>
        <div className="min-w-0 flex-1 space-y-2 text-sm">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-ghost min-h-10 px-3 text-sm" onClick={() => input.current?.click()} disabled={busy}>
              {busy ? "তৈরি হচ্ছে..." : preview && !removed ? "বদলাও" : "ছবি বাছো"}
            </button>
            {preview && !removed && (
              <button type="button" className="inline-flex items-center gap-1 px-2 text-danger" onClick={() => { setRemoved(true); if (input.current) input.current.value = ""; }}>
                <Trash2 size={15} /> সরাও
              </button>
            )}
          </div>
          <p className="text-xs text-muted">বা এখানে ড্র্যাগ করে ছাড়ো। PNG/SVG স্বচ্ছ ব্যাকগ্রাউন্ডে সবচেয়ে ভালো দেখায়।</p>
          {err && <p className="text-xs text-danger">{err}</p>}
        </div>
      </div>
      <input ref={input} type="file" name={name} accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={(e) => take(e.target.files?.[0])} />
      {removed && <input type="hidden" name={`${name}Remove`} value="1" />}
    </div>
  );
}
