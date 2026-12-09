"use client";
/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { Play } from "lucide-react";
import { track } from "./track";

export function youTubeId(url: string) {
  const m = url.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/);
  return m?.[1] ?? null;
}

/** Thumbnail first; the iframe loads only after a tap (lite embed). Facebook videos open in a new tab. */
export function LiteVideo({ url, title, thumbnail, matchId, compact }: { url: string; title: string; thumbnail?: string | null; matchId?: string; compact?: boolean }) {
  const [play, setPlay] = useState(false);
  const yt = youTubeId(url);
  const thumb = thumbnail ?? (yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : null);
  const onClick = () => {
    track({ type: "video_click", matchId, platform: yt ? "youtube" : "facebook" });
    if (yt) setPlay(true);
    else window.open(url, "_blank", "noopener");
  };
  return (
    <div className={compact ? "w-60 shrink-0" : "w-full"}>
      <div className="relative aspect-video overflow-hidden rounded-xl bg-surface-2">
        {play && yt ? (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${yt}?autoplay=1`}
            title={title}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <button onClick={onClick} className="absolute inset-0 flex items-center justify-center" aria-label={title}>
            {thumb && <img src={thumb} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />}
            <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-danger shadow-lg">
              <Play fill="white" className="ml-1 text-white" />
            </span>
          </button>
        )}
      </div>
      <p className="mt-1.5 line-clamp-2 text-sm">{title}</p>
    </div>
  );
}
