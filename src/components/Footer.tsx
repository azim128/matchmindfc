import Link from "next/link";
import { bn, SOCIAL } from "@/lib/bn";

export function Footer() {
  return (
    <footer className="mx-auto max-w-md px-4 pb-24 text-sm text-muted">
      <div className="flex items-center justify-center gap-5 py-4">
        <a href={SOCIAL.youtube} target="_blank" rel="noopener" className="hover:text-text">YouTube</a>
        <a href={SOCIAL.facebook} target="_blank" rel="noopener" className="hover:text-text">Facebook</a>
        <a href={SOCIAL.instagram} target="_blank" rel="noopener" className="hover:text-text">Instagram</a>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center">
        <Link href="/matchmind" className="text-accent">{bn.footer.partner}</Link>
        <Link href="/terms">{bn.footer.terms}</Link>
        <Link href="/privacy">{bn.footer.privacy}</Link>
      </div>
      <p className="mt-3 text-center text-xs">ফ্রি, স্কিল-ভিত্তিক খেলা। এটা জুয়া নয়।</p>
    </footer>
  );
}
