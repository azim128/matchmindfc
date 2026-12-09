"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Trophy, Ticket, UserRound } from "lucide-react";
import { bn } from "@/lib/bn";

const items = [
  { href: "/", label: bn.nav.home, Icon: Home },
  { href: "/leaderboard", label: bn.nav.leaderboard, Icon: Trophy },
  { href: "/me", label: bn.nav.mine, Icon: Ticket },
  { href: "/profile", label: bn.nav.profile, Icon: UserRound },
];

export function BottomNav() {
  const path = usePathname();
  if (path.startsWith("/admin")) return null;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-[#06211a]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {items.map(({ href, label, Icon }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-16 flex-col items-center justify-center gap-1 text-[12px] ${active ? "font-bold text-chalk" : "text-muted"}`}
              >
                {active && <span className="absolute top-0 h-[3px] w-10 rounded-b-full bg-primary" />}
                <Icon size={22} strokeWidth={active ? 2.4 : 1.9} className={active ? "text-accent" : ""} />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
