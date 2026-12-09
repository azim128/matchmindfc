import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Share-card fonts and pre-rendered Bangla text are read from disk at runtime.
  outputFileTracingIncludes: {
    "/api/card/[id]": ["./assets/**/*", "./public/logo.svg"],
    "/p/[id]/og": ["./assets/**/*", "./public/logo.svg"],
    "/match/[slug]/opengraph-image": ["./assets/**/*", "./public/logo.svg"],
    "/r/[slug]/s/[userId]/card": ["./assets/**/*", "./public/logo.svg"],
  },
  images: { unoptimized: true },
  // Admin image uploads go through server actions (default limit is 1 MB).
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
};

export default nextConfig;
