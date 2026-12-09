import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { BottomNav } from "@/components/BottomNav";
import { RefCapture } from "@/components/RefCapture";
import { Footer } from "@/components/Footer";
import { bn } from "@/lib/bn";
import { siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "MatchMind Predictor — স্কোর প্রেডিক্ট করো", template: "%s · MatchMind" },
  description: bn.tagline,
  openGraph: { siteName: "MatchMind Predictor", locale: "bn_BD", type: "website" },
};

export const viewport: Viewport = { themeColor: "#0B1220", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn">
      <head>
        <link rel="preload" href="/fonts/hind-siliguri-bengali-400-normal.woff2" as="font" type="font/woff2" crossOrigin="" />
        <link rel="preload" href="/fonts/hind-siliguri-bengali-700-normal.woff2" as="font" type="font/woff2" crossOrigin="" />
      </head>
      <body className="min-h-dvh">
        <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-md items-center justify-between px-4">
            <Link href="/" className="flex items-center gap-2 font-bold">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.svg" alt="" width={28} height={28} />
              <span>MatchMind <span className="text-primary">Predictor</span></span>
            </Link>
            <Link href="/matchmind" className="text-sm text-muted">MatchMind FC</Link>
          </div>
        </header>
        <main className="mx-auto max-w-md px-4 pb-28 pt-4">{children}</main>
        <Footer />
        <BottomNav />
        <RefCapture />
        <Analytics />
      </body>
    </html>
  );
}
