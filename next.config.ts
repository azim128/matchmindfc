import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Share-card fonts and pre-rendered Bangla text are read from disk at runtime.
  outputFileTracingIncludes: {
    "/api/card/[id]": ["./assets/**/*", "./public/logo-mark.png"],
    "/p/[id]/og": ["./assets/**/*", "./public/logo-mark.png"],
    "/match/[slug]/opengraph-image": ["./assets/**/*", "./public/logo-mark.png"],
    "/r/[slug]/s/[userId]/card": ["./assets/**/*", "./public/logo-mark.png"],
    "/r/[slug]/opengraph-image": ["./assets/**/*", "./public/logo-mark.png"],
    "/opengraph-image": ["./assets/**/*", "./public/logo.png"],
    "/w/[key]/card": ["./assets/**/*", "./public/logo-mark.png"],
  },
  images: { unoptimized: true },
  // Put og:image and the other share tags in <head> for every visitor. By default Next streams them
  // into <body> for clients it doesn't recognise as bots, and link-preview crawlers (Facebook,
  // Messenger, WhatsApp, Telegram, Viber...) only read <head>, so shared links showed no card.
  htmlLimitedBots: /.*/,
  // Admin image uploads go through server actions (default limit is 1 MB).
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
};

export default nextConfig;
