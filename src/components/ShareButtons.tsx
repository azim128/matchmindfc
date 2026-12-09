"use client";

import { useEffect, useRef, useState } from "react";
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

  // Fetch the story image ahead of time: iOS Safari only opens the share sheet if navigator.share()
  // runs right after the tap, so we can't wait for a download inside the click handler.
  const storyFile = useRef<File | null>(null);
  useEffect(() => {
    if (!native) return;
    let live = true;
    fetch(`${cardBase}?format=story`)
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => {
        if (live && b) storyFile.current = new File([b], "matchmind-prediction.png", { type: "image/png" });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [cardBase, native]);

  const nativeShare = async () => {
    const shareUrl = link("native");
    const file = storyFile.current;
    try {
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: `${text} ${shareUrl}` });
      } else {
        await navigator.share({ text, url: shareUrl });
      }
      track({ type: "share", matchId, platform: "native" });
    } catch (e) {
      if ((e as Error).name !== "AbortError") await copy(); // share sheet unavailable: copy instead
    }
  };

  const open = (platform: string, href: string) => {
    track({ type: "share", matchId, platform });
    const w = window.open(href, "_blank", "noopener");
    if (w === null && !href.startsWith("http")) window.location.href = href;
  };

  const isMobile = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  const messenger = async () => {
    const l = link("messenger");
    if (isMobile()) {
      track({ type: "share", matchId, platform: "messenger" });
      window.location.href = `fb-messenger://share/?link=${encodeURIComponent(l)}`;
      return;
    }
    // Desktop has no Messenger share link: copy the message and open Messenger to paste it.
    await copy("messenger");
    window.open("https://www.messenger.com/", "_blank", "noopener");
  };

  async function copy(platform = "copy") {
    const value = `${text} ${link(platform)}`;
    let ok = false;
    try {
      await navigator.clipboard.writeText(value);
      ok = true;
    } catch {
      // In-app browsers (Facebook, Instagram) often block the clipboard API: fall back to a hidden textarea.
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      ok = document.execCommand("copy");
      ta.remove();
    }
    if (!ok) {
      window.prompt("লিংকটা কপি করো", value);
      return;
    }
    track({ type: "share", matchId, platform });
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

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
          onClick={messenger}
        >
          Messenger
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button className="btn btn-ghost" onClick={() => copy()}>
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
