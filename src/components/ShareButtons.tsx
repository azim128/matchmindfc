"use client";

import { useState } from "react";
import { useClientValue } from "./useClient";
import { Copy, Download, Share2 } from "lucide-react";
import { bn } from "@/lib/bn";
import { track } from "./track";

function isInApp() {
  if (typeof navigator === "undefined") return false;
  return /FBAN|FBAV|FB_IAB|Instagram|Messenger/i.test(navigator.userAgent);
}

export function ShareButtons({
  cardBase,
  matchId,
  url,
  text,
  refUserId,
}: {
  /** Image route that accepts ?format=story|square, e.g. /api/card/<id> */
  cardBase: string;
  matchId?: string;
  url: string;
  text: string;
  refUserId?: string | null;
}) {
  const [copied, setCopied] = useState(false);
  const native = useClientValue(() => typeof navigator.share === "function" && !isInApp(), false);

  const link = (src: string) => {
    const u = new URL(url);
    if (refUserId) u.searchParams.set("ref", refUserId);
    u.searchParams.set("src", src);
    return u.toString();
  };

  const nativeShare = async () => {
    const shareUrl = link("native");
    try {
      // Try to include the story image as a file (works on most Android/iOS browsers).
      const res = await fetch(`${cardBase}?format=story`);
      const blob = await res.blob();
      const file = new File([blob], "matchmind-prediction.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: `${text} ${shareUrl}`, url: shareUrl });
      } else {
        await navigator.share({ text, url: shareUrl });
      }
      track({ type: "share", matchId, platform: "native" });
    } catch {
      /* user cancelled */
    }
  };

  const open = (platform: string, href: string) => {
    track({ type: "share", matchId, platform });
    window.open(href, "_blank", "noopener");
  };

  const copy = async () => {
    await navigator.clipboard.writeText(`${text} ${link("copy")}`);
    track({ type: "share", matchId, platform: "copy" });
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-3">
      {native && (
        <button onClick={nativeShare} className="btn btn-primary w-full text-lg">
          <Share2 size={20} /> {bn.share.button}
        </button>
      )}
      <div className="grid grid-cols-3 gap-2">
        <button className="btn !px-2 text-white" style={{ background: "#25D366" }} onClick={() => open("whatsapp", `https://wa.me/?text=${encodeURIComponent(`${text} ${link("whatsapp")}`)}`)}>
          WhatsApp
        </button>
        <button className="btn !px-2 text-white" style={{ background: "#1877F2" }} onClick={() => open("facebook", `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link("facebook"))}`)}>
          Facebook
        </button>
        <button
          className="btn !px-2 text-white"
          style={{ background: "#0084FF" }}
          onClick={() => open("messenger", `fb-messenger://share/?link=${encodeURIComponent(link("messenger"))}`)}
        >
          Messenger
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button className="btn btn-ghost" onClick={copy}>
          <Copy size={18} /> {copied ? bn.share.copied : bn.share.copy}
        </button>
        <a className="btn btn-ghost" href={`${cardBase}?format=story&dl=1`} onClick={() => track({ type: "share", matchId, platform: "story_download" })}>
          <Download size={18} /> স্টোরি ছবি
        </a>
      </div>
      <a className="block text-center text-sm text-muted underline" href={`${cardBase}?format=square&dl=1`} onClick={() => track({ type: "share", matchId, platform: "square_download" })}>
        {bn.share.downloadSquare} (Instagram/Facebook পোস্ট)
      </a>
    </div>
  );
}
