import { sendTestEmail } from "@/app/actions/admin";
import { ActionForm } from "@/components/admin/ActionForm";
import { DEFAULT_FROM, emailConfigured, emailFrom, resendDomains } from "@/lib/email";

export const dynamic = "force-dynamic";

function Row({ ok, title, children }: { ok: boolean | null; title: string; children: React.ReactNode }) {
  const dot = ok === null ? "bg-muted" : ok ? "bg-win" : "bg-accent";
  return (
    <li className="flex gap-3 p-4">
      <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} />
      <div className="min-w-0 space-y-1 text-sm">
        <p className="font-semibold">{title}</p>
        <div className="text-muted">{children}</div>
      </div>
    </li>
  );
}

export default async function AdminEmail() {
  const configured = emailConfigured();
  const from = emailFrom();
  const usingTestSender = from === DEFAULT_FROM;
  const domains = configured ? await resendDomains() : null;
  const fromDomain = from.match(/@([^>\s]+)/)?.[1]?.toLowerCase();
  const verified = domains?.some((d) => d.name.toLowerCase() === fromDomain && d.status === "verified") ?? null;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">ইমেইল (Resend)</h1>
        <p className="mt-1 text-sm text-muted">পাসওয়ার্ড রিসেটের কোড MatchMind-এর নামে Resend দিয়ে যাবে, Neon-এর সাধারণ ইমেইলের বদলে।</p>
      </div>

      <ul className="card divide-y divide-line">
        <Row ok={configured} title="Resend API key">{configured ? "Vercel-এ RESEND_API_KEY পাওয়া গেছে।" : "Vercel-এ RESEND_API_KEY নেই।"}</Row>
        <Row ok={usingTestSender ? false : verified} title={`পাঠানোর ঠিকানা: ${from}`}>
          {usingTestSender ? (
            <>এটা Resend-এর টেস্ট ঠিকানা, শুধু তোমার Resend অ্যাকাউন্টের ইমেইলে যাবে। সবার কাছে পাঠাতে Resend-এ নিজের ডোমেইন যাচাই করো, তারপর Vercel-এ <code>RESEND_FROM</code> দাও (যেমন <code>MatchMind &lt;no-reply@তোমার-ডোমেইন&gt;</code>)।</>
          ) : verified === false ? (
            <>Resend-এ <b>{fromDomain}</b> এখনো যাচাই হয়নি। Resend → Domains-এ DNS রেকর্ড বসাও।</>
          ) : verified ? (
            <>ডোমেইন যাচাই হয়েছে, সবার কাছে ইমেইল যাবে।</>
          ) : (
            <>ডোমেইনের অবস্থা দেখা যায়নি (key শুধু পাঠানোর অনুমতি দেয়)। নিচে টেস্ট ইমেইল পাঠিয়ে দেখো।</>
          )}
        </Row>
        {domains && (
          <Row ok={null} title="Resend-এ তোমার ডোমেইন">
            {domains.length ? domains.map((d) => <span key={d.name} className="mr-3 inline-block">{d.name} ({d.status})</span>) : "কোনো ডোমেইন যোগ করা নেই"}
          </Row>
        )}
      </ul>

      <ActionForm action={sendTestEmail} submit="আমাকে টেস্ট ইমেইল পাঠাও" className="card space-y-3 p-4">
        <p className="text-sm text-muted">তোমার অ্যাডমিন ইমেইলে একটা নমুনা রিসেট-কোড ইমেইল যাবে। এটা এলে বুঝবে Resend ঠিকমতো কাজ করছে।</p>
      </ActionForm>
    </div>
  );
}
