"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Trophy, ListChecks, UserRound } from "lucide-react";
import { bn } from "@/lib/bn";

const items = [
  { href: "/", label: bn.nav.home, Icon: Home },
  { href: "/leaderboard", label: bn.nav.leaderboard, Icon: Trophy },
  { href: "/me", label: bn.nav.mine, Icon: ListChecks },
  { href: "/profile", label: bn.nav.profile, Icon: UserRound },
];

export function BottomNav() {
  const path = usePathname();
  if (path.startsWith("/admin")) return null;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {items.map(({ href, label, Icon }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <li key={href}>
              <Link href={href} className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs ${active ? "text-primary" : "text-muted"}`}>
                <Icon size={22} strokeWidth={active ? 2.5 : 2} />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
