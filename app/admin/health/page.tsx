import { CheckCircle2, CircleAlert } from "lucide-react";
import { Card, PageHeader, Table, Td, Th } from "@/components/ui";
import { requireAdmin } from "@/lib/admin";
import { aiReady } from "@/lib/ai";
import { legalReady, missingCompany } from "@/lib/company";
import { date } from "@/lib/format";
import { serviceDb } from "@/lib/supabase/server";
export const metadata = { title: "System health" };
type Health = { db_size: string; errors_24h: number; recent_errors: { id: string; scope: string; message: string; created_at: string }[]; last_payment_event: string | null; balance_mismatches: number };
export default async function Page() {
  const { client } = await requireAdmin(), t = performance.now();
  const { data, error } = await client.rpc("admin_health"), ms = Math.round(performance.now() - t);
  if (error) throw error;
  const h = data as unknown as Health, admin = serviceDb();
  const storage = admin ? await admin.storage.getBucket("attachments") : null;
  const on = (v?: string) => Boolean(v), live = process.env.MIDTRANS_IS_PRODUCTION === "true";
  const checks: [string, boolean, string][] = [
    ["Database", true, `Answered in ${ms} ms, ${h.db_size} used`],
    ["Account balances", h.balance_mismatches === 0, h.balance_mismatches ? `${h.balance_mismatches} accounts do not match their ledger` : "Every balance matches its ledger"],
    ["File storage", Boolean(storage?.data), storage?.data ? "Reachable" : admin ? "Could not be reached" : "SUPABASE_SECRET_KEY is missing"],
    ["Errors in 24 hours", h.errors_24h === 0, String(h.errors_24h)],
    ["Payments (Midtrans)", on(process.env.MIDTRANS_SERVER_KEY), on(process.env.MIDTRANS_SERVER_KEY) ? `${live ? "Production" : "Sandbox"} mode. Last event: ${h.last_payment_event ? date(h.last_payment_event, undefined, true) : "none yet"}` : "MIDTRANS_SERVER_KEY is missing"],
    ["AI assistant", aiReady(), aiReady() ? "Key is set" : "ANTHROPIC_API_KEY is missing"],
    ["Invitation emails", on(process.env.RESEND_API_KEY) && on(process.env.EMAIL_FROM), on(process.env.RESEND_API_KEY) && on(process.env.EMAIL_FROM) ? "Key is set" : "Optional. RESEND_API_KEY or EMAIL_FROM is missing, so owners share links themselves"],
    ["Legal and contact pages", legalReady, legalReady ? "Published" : `Hidden. Missing: ${missingCompany().join(", ")}`],
    ["Daily reminders", on(process.env.CRON_SECRET), on(process.env.CRON_SECRET) ? "Secret is set" : "CRON_SECRET is missing"],
  ];
  return <><PageHeader title="System health" /><Card flush><ul className="divide-y">{checks.map(([n, ok, d]) => <li key={n} className="flex items-start gap-3 px-5 py-3.5 text-sm">{ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-good-ink" aria-label="Good" /> : <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-700" aria-label="Needs attention" />}<span className="grid flex-1 gap-0.5 sm:grid-cols-[14rem_1fr]"><span className="font-medium">{n}</span><span className="text-muted">{d}</span></span></li>)}</ul></Card>
    <Card title="Latest errors" flush className="mt-6">{h.recent_errors.length ? <div className="border-t"><Table label="Latest errors" head={<><Th>When</Th><Th>Where</Th><Th>Message</Th></>}>{h.recent_errors.map((e) => <tr key={e.id}><Td className="num whitespace-nowrap text-muted">{date(e.created_at, undefined, true)}</Td><Td>{e.scope}</Td><Td className="break-words">{e.message}</Td></tr>)}</Table></div> : <p className="px-5 pb-6 text-sm text-muted">No errors have been logged.</p>}</Card></>;
}
