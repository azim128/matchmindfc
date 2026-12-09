import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Share-card fonts and pre-rendered Bangla text are read from disk at runtime.
  outputFileTracingIncludes: {
    "/api/card/[id]": ["./assets/**/*", "./public/logo-256.png"],
    "/p/[id]/og": ["./assets/**/*", "./public/logo-256.png"],
    "/match/[slug]/opengraph-image": ["./assets/**/*", "./public/logo-256.png"],
    "/r/[slug]/s/[userId]/card": ["./assets/**/*", "./public/logo-256.png"],
  },
  images: { unoptimized: true },
  // Admin image uploads go through server actions (default limit is 1 MB).
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
};

export default nextConfig;
