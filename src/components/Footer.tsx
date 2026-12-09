import Link from "next/link";
import { bn, SOCIAL } from "@/lib/bn";

export function Footer() {
  return (
    <footer className="mx-auto max-w-md px-4 pb-24 pt-6 text-sm text-muted">
      <div className="border-t border-dashed border-line pt-5">
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <a href={SOCIAL.youtube} target="_blank" rel="noopener" className="hover:text-chalk">YouTube</a>
          <a href={SOCIAL.facebook} target="_blank" rel="noopener" className="hover:text-chalk">Facebook</a>
          {SOCIAL.instagram && <a href={SOCIAL.instagram} target="_blank" rel="noopener" className="hover:text-chalk">Instagram</a>}
          <Link href="/contact" className="hover:text-chalk">যোগাযোগ</Link>
          <Link href="/terms" className="hover:text-chalk">{bn.footer.terms}</Link>
          <Link href="/privacy" className="hover:text-chalk">{bn.footer.privacy}</Link>
        </div>
        <Link href="/contact?type=brand" className="mt-3 block text-center font-semibold text-accent">{bn.footer.partner}</Link>
        <p className="mt-3 text-center text-xs">ফ্রি, স্কিল-ভিত্তিক খেলা। কোনো টাকা লাগে না, এটা জুয়া নয়।</p>
      </div>
    </footer>
  );
}
