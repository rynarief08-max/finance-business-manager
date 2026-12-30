import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { ViewDrawer } from "@/components/client";
import { Conversation } from "@/components/ticket";
import { Card, EmptyState, PageHeader, Status } from "@/components/ui";
import { getContext } from "@/lib/context";
import { date, label } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import { TicketButton } from "./ticket-form";
export const metadata = { title: "Help Center" };

const faq: [string, string][] = [
  ["What is the difference between cash and accrual basis?", "Cash basis counts income and expenses on the day money moves. Accrual basis counts them on the invoice or bill date, even if it is paid later. Every report says which one it uses, and you can choose your default in Business Settings."],
  ["Why does my profit differ from the change in my cash balance?", "Profit leaves out money that is not income or a cost: opening balances, transfers between your accounts and asset purchases. The Cash Flow Statement shows all of these and explains the change in cash."],
  ["Why is an unpaid invoice missing from my income?", "Receivables and bills only touch your cash accounts once you record a payment. Until then they appear under Receivables or Payables. On accrual reports they already count on the issue date."],
  ["How do I record money moved from the bank to an e-wallet?", "Use Transfer on the Transactions or Cash Accounts page. It lowers one account and raises the other, and is never counted as income or an expense."],
  ["I recorded a payment twice or for the wrong amount. What now?", "Open the receivable or bill, find the payment in its history and choose Void. The account balance and the amount left to pay are both restored."],
  ["Does the app calculate depreciation?", "No. You update an asset's current value yourself, and each change is kept in its history. Ask your accountant which values to use for tax."],
  ["What happens when my paid plan ends?", "You move to the Free plan. Nothing is deleted and existing records stay readable, but paid features pause until you renew."],
  ["Who can see my data?", "Only people you invite, within the role you give them. Each business is kept separate."],
];
export default async function Page({ params, searchParams }: { params: Promise<{ bid: string }>; searchParams: Promise<{ ticket?: string; view?: string }> }) {
  const { bid } = await params, q = await searchParams, ctx = await getContext(bid), client = await db();
  const { data: { user } } = await client.auth.getUser();
  const { data: tickets } = await client.from("support_tickets").select("*").eq("user_id", user!.id).order("updated_at", { ascending: false }).limit(50);
  const open = tickets?.find((t) => t.id === (q.view ?? q.ticket));
  const { data: messages } = open ? await client.from("support_ticket_messages").select("id,from_staff,body,created_at").eq("ticket_id", open.id).order("created_at") : { data: null };
  return (
    <>
      <PageHeader title="Help Center" description="Answers to common questions, and a way to reach support."><TicketButton bid={bid} /></PageHeader>
      <div className="grid items-start gap-6 grid-cols-1 xl:grid-cols-[1.4fr_1fr]">
        <Card title="Common questions" flush><div className="divide-y border-t">{faq.map(([h, a]) => <details key={h} className="group px-5 py-1"><summary className="cursor-pointer py-3 text-sm font-medium marker:text-muted">{h}</summary><p className="max-w-prose pb-4 text-sm text-muted">{a}</p></details>)}</div></Card>
        <Card title="Your support tickets" flush>{tickets?.length ? <ul className="divide-y border-t">{tickets.map((t) => <li key={t.id}><Link scroll={false} href={`?view=${t.id}`} className="flex items-center justify-between gap-3 px-5 py-3 text-sm hover:bg-slate-50"><span className="min-w-0"><span className="block truncate font-medium">{t.subject}</span><span className="text-xs text-muted">{label(t.category)}, updated {date(t.updated_at)}</span></span><Status value={t.status} /></Link></li>)}</ul> : <EmptyState icon={LifeBuoy} title="No tickets yet">Contact support and the conversation will be kept here.{ctx.has("priority_support") && " Your plan includes priority support."}</EmptyState>}</Card>
      </div>
      {open && <ViewDrawer title={open.subject}><div className="mb-4 flex gap-2"><Status value={open.status} /></div><Conversation id={open.id} messages={messages ?? []} /></ViewDrawer>}
    </>
  );
}
