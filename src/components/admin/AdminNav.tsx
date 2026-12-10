"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Award, CalendarDays, Inbox, Gift, Handshake, LayoutDashboard, Layers, Mail, Shield, Trophy, Users, Video, ArrowLeft } from "lucide-react";

const tabs = [
  { href: "/admin", label: "ড্যাশবোর্ড", Icon: LayoutDashboard },
  { href: "/admin/rounds", label: "ব্যাচ", Icon: Layers },
  { href: "/admin/matches", label: "ম্যাচ", Icon: CalendarDays },
  { href: "/admin/results", label: "ফলাফল", Icon: Trophy },
  { href: "/admin/teams", label: "দল ও লিগ", Icon: Shield },
  { href: "/admin/sponsors", label: "স্পনসর", Icon: Handshake },
  { href: "/admin/prizes", label: "পুরস্কার", Icon: Gift },
  { href: "/admin/winners", label: "বিজয়ী শেয়ার", Icon: Award },
  { href: "/admin/videos", label: "ভিডিও", Icon: Video },
  { href: "/admin/messages", label: "বার্তা", Icon: Inbox },
  { href: "/admin/users", label: "ইউজার", Icon: Users },
  { href: "/admin/email", label: "ইমেইল", Icon: Mail },
];

export function AdminNav() {
  const path = usePathname();
  const on = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
  return (
    <>
      {/* Phone: scrolling chips */}
      <nav className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:hidden">
        {tabs.map(({ href, label }) => (
          <Link key={href} href={href} aria-current={on(href) ? "page" : undefined}
            className={`shrink-0 rounded-full border px-4 py-2 text-sm ${on(href) ? "border-accent bg-accent font-semibold text-bg" : "border-line bg-surface"}`}>
            {label}
          </Link>
        ))}
      </nav>
      {/* Desktop: sticky sidebar */}
      <nav className="sticky top-20 hidden w-56 shrink-0 self-start lg:block" aria-label="অ্যাডমিন">
        <p className="mb-3 px-3 font-display text-lg font-bold">অ্যাডমিন</p>
        <ul className="space-y-0.5">
          {tabs.map(({ href, label, Icon }) => (
            <li key={href}>
              <Link href={href} aria-current={on(href) ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] ${on(href) ? "bg-surface-2 font-semibold text-chalk" : "text-muted hover:bg-surface hover:text-chalk"}`}>
                <Icon size={18} className={on(href) ? "text-accent" : ""} />
                {label}
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/" className="mt-6 flex items-center gap-2 px-3 text-sm text-muted hover:text-chalk"><ArrowLeft size={16} /> অ্যাপে ফিরে যাও</Link>
      </nav>
    </>
  );
}

/** Form on the left (sticky on desktop), list on the right. Stacks on phones. */
export function Split({ form, children }: { form: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)] lg:items-start lg:gap-8">
      <div className="space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:pr-1">{form}</div>
      <div className="min-w-0 space-y-4">{children}</div>
    </div>
  );
}
