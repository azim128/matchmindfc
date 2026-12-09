import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Analytics } from "@vercel/analytics/next";
import { YouTubeIcon } from "@/components/icons/YouTubeIcon";
import "./globals.css";
import { BottomNav } from "@/components/BottomNav";
import { RefCapture } from "@/components/RefCapture";
import { Footer } from "@/components/Footer";
import { Container } from "@/components/Container";
import { bn, SOCIAL } from "@/lib/bn";
import { siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "MatchMind Predictor: স্কোর প্রেডিক্ট করো", template: "%s · MatchMind" },
  description: bn.tagline,
  openGraph: { siteName: "MatchMind Predictor", locale: "bn_BD", type: "website", images: [{ url: "/logo.png", width: 512, height: 512 }] },
};

export const viewport: Viewport = { themeColor: "#072619", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn">
      <head>
        <link rel="preload" href="/fonts/hind-siliguri-bengali-400-normal.woff2" as="font" type="font/woff2" crossOrigin="" />
        <link rel="preload" href="/fonts/anek-bangla-bengali-800-normal.woff2" as="font" type="font/woff2" crossOrigin="" />
      </head>
      <body className="min-h-dvh">
        <header className="sticky top-0 z-30 border-b border-line/70 bg-bg/85 backdrop-blur-md">
          <Container className="flex h-14 items-center justify-between px-4">
            <Link href="/" className="flex items-center gap-2.5" aria-label="MatchMind Predictor হোম">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-256.png" alt="MatchMind FC" width={36} height={36} className="rounded-full" />
              <span className="font-display text-[19px] font-extrabold leading-none">
                MatchMind
                <span className="block text-[11px] font-semibold tracking-wide text-muted">প্রেডিক্টর</span>
              </span>
            </Link>
            <a
              href={SOCIAL.youtube}
              target="_blank"
              rel="noopener"
              className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-semibold"
            >
              <YouTubeIcon size={17} className="text-primary" /> চ্যানেল
            </a>
          </Container>
        </header>
        <Container as="main" className="px-4 pb-28 pt-5">{children}</Container>
        <Footer />
        <BottomNav />
        <RefCapture />
        <Analytics />
      </body>
    </html>
  );
}
