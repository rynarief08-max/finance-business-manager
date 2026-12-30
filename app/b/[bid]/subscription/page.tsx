import Link from "next/link";
import { ReceiptText } from "lucide-react";
import { FullVersion } from "@/components/plans";
import { Card, EmptyState, LinkButton, Notice, PageHeader, Status, Table, Td, Th, buttonDisabled } from "@/components/ui";
import { getContext } from "@/lib/context";
import { date, label, money } from "@/lib/format";
import { paymentsReady } from "@/lib/midtrans";
import { freeLimits, type Plan } from "@/lib/plans";
import { db } from "@/lib/supabase/server";
import { CheckButton } from "./actions";
export const metadata = { title: "Full version" };

type Mine = { plan: Plan; bought_at: string | null; ai_used: number };
export default async function Page({ params, searchParams }: { params: Promise<{ bid: string }>; searchParams: Promise<{ order?: string }> }) {
  const { bid } = await params, { order } = await searchParams;
  const ctx = await getContext(bid, "billing.manage"), client = await db();
  const [{ data: mine }, { data: full }, { data: invoices }] = await Promise.all([
    client.rpc("my_purchase"), client.from("subscription_plans").select("*").eq("code", "full").single(),
    client.from("invoices").select("*").eq("user_id", ctx.business.owner_id).order("created_at", { ascending: false }).limit(24),
  ]);
  const { plan, bought_at, ai_used } = mine as unknown as Mine, owned = plan.code === "full";
  const back = order ? invoices?.find((i) => i.order_id === order) : null, ready = paymentsReady();
  return (
    <>
      <PageHeader title="Full version" description="One payment covers every business you own." />
      {back && (back.status === "paid" ? <Notice>Payment received. The full version is active.</Notice> : back.status === "pending" ? <Notice tone="warn" action={<CheckButton order={back.order_id} />}>We are waiting for Midtrans to confirm your payment. Bank transfers can take a few minutes. Every feature opens as soon as it arrives.</Notice> : <Notice tone="bad">This payment did not go through ({label(back.status).toLowerCase()}). You can try again below.</Notice>)}
      {!owned && !ready && <Notice tone="warn">Payments are not configured on this server yet, so the full version cannot be bought. Add <code>MIDTRANS_SERVER_KEY</code> to the environment.</Notice>}
      {owned ? <Card><p className="text-lg font-semibold">You own the full version</p><p className="mt-2 max-w-prose text-sm text-muted">Bought on {date(bought_at!)}. Every feature is open and there is nothing more to pay.{plan.ai_monthly_quota > 0 && ` ${ai_used} of ${plan.ai_monthly_quota} AI questions used this month.`}</p></Card>
        : <><FullVersion plan={full!} action={full!.is_active ? <LinkButton className="w-full" href={`/b/${bid}/subscription/checkout`}>Buy the full version</LinkButton> : <span className={buttonDisabled}>Not for sale yet</span>} />
          <p className="mt-4 max-w-prose text-sm text-muted">{plan.code === "free" ? `You have not bought it yet. ${freeLimits(plan)} ${ctx.business.name} has used ${ctx.usage.transactions} this month.` : `Your ${plan.name} plan stays active until the end of the month you paid for.`}</p></>}
      <Card flush title="Invoices" className="mt-8">{invoices?.length ? <div className="border-t"><Table label="Invoices" head={<><Th>Invoice</Th><Th className="text-right">Amount</Th><Th>Status</Th></>}>{invoices.map((i) => <tr key={i.id}><Td><Link className="font-medium text-brand hover:underline" href={`/b/${bid}/subscription/invoice/${i.id}`}>{i.order_id}</Link><span className="block text-xs text-muted">{date(i.created_at)}</span></Td><Td className="num text-right whitespace-nowrap">{money(i.amount)}</Td><Td><Status value={i.status === "pending" && new Date(i.expires_at) < new Date() ? "expired" : i.status} /></Td></tr>)}</Table></div> : <EmptyState icon={ReceiptText} title="No invoices yet">Your invoice appears here when you start a payment.</EmptyState>}</Card>
    </>
  );
}
