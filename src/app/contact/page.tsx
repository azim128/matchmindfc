import { KINDS } from "@/lib/contact";
import { ContactForm } from "@/components/ContactForm";
import { SOCIAL } from "@/lib/bn";
import { getCurrentUser } from "@/lib/session";

export const metadata = { title: "যোগাযোগ", description: "MatchMind-এ বার্তা পাঠাও: ব্র্যান্ড পার্টনারশিপ, সমস্যা, পুরস্কার বা পরামর্শ।" };
export const dynamic = "force-dynamic";

export default async function Contact({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const type = (await searchParams).type;
  const initial = type && type in KINDS ? type : "feedback";
  const user = await getCurrentUser().catch(() => null);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-[30px] font-extrabold leading-none">যোগাযোগ</h1>
        <p className="mt-2 text-sm text-muted">সমস্যা, পরামর্শ, পুরস্কার বা ব্র্যান্ড পার্টনারশিপ, যা-ই হোক লিখে পাঠাও।</p>
      </div>
      <ContactForm kinds={KINDS} initialKind={initial} defaultName={user?.name} defaultContact={user?.phone ?? user?.email ?? undefined} />
      <p className="text-center text-sm text-muted">
        অথবা সরাসরি <a href={SOCIAL.facebook} target="_blank" rel="noopener" className="text-accent underline">Facebook পেজে মেসেজ দাও</a>
      </p>
    </div>
  );
}
