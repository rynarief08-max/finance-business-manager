import Link from "next/link";
import { ReceiptText } from "lucide-react";
import { PlanCards, PlanTable } from "@/components/plans";
import { Card, EmptyState, LinkButton, Notice, PageHeader, Status, Table, Td, Th, buttonDisabled } from "@/components/ui";
import { getContext } from "@/lib/context";
import { date, label, money } from "@/lib/format";
import { paymentsReady } from "@/lib/midtrans";
import type { Plan } from "@/lib/plans";
import { db } from "@/lib/supabase/server";
import { CheckButton, ScheduleButton } from "./actions";
export const metadata = { title: "Subscription" };

type Mine = { plan: Plan; current: null | { period_start: string; period_end: string; cancel_at_period_end: boolean; next_plan: string | null }; paid_until: string | null; ai_used: number };
export default async function Page({ params, searchParams }: { params: Promise<{ bid: string }>; searchParams: Promise<{ order?: string }> }) {
  const { bid } = await params, { order } = await searchParams;
  const ctx = await getContext(bid, "billing.manage"), client = await db();
  const [{ data: mine }, { data: plans }, { data: invoices }, { data: history }] = await Promise.all([
    client.rpc("my_subscription"), client.from("subscription_plans").select("*").eq("is_active", true).order("sort_order"),
    client.from("invoices").select("*, subscription_plans(name)").eq("user_id", ctx.business.owner_id).order("created_at", { ascending: false }).limit(24),
    client.from("subscriptions").select("*, subscription_plans!subscriptions_plan_id_fkey(name)").eq("user_id", ctx.business.owner_id).order("period_start", { ascending: false }).limit(24),
  ]);
  const { plan, current, paid_until, ai_used } = mine as unknown as Mine;
  const next = plans?.find((p) => p.code === current?.next_plan), ends = paid_until ? date(paid_until) : "";
  const back = order ? invoices?.find((i) => i.order_id === order) : null, ready = paymentsReady();
  const state = (s: NonNullable<typeof history>[number]) => (s.status !== "active" ? s.status : new Date(s.period_end) <= new Date() ? "expired" : new Date(s.period_start) > new Date() ? "upcoming" : s.cancel_at_period_end ? "cancelling" : "active");
  return (
    <>
      <PageHeader title="Subscription" description="Your plan covers every business you own." />
      {back && (back.status === "paid" ? <Notice>Payment received. Your {back.subscription_plans?.name} plan is active.</Notice> : back.status === "pending" ? <Notice tone="warn" action={<CheckButton order={back.order_id} />}>We are waiting for Midtrans to confirm your payment. Bank transfers can take a few minutes. Your plan starts as soon as it arrives.</Notice> : <Notice tone="bad">This payment did not go through ({label(back.status).toLowerCase()}). You can try again below.</Notice>)}
      {!ready && <Notice tone="warn">Payments are not configured on this server yet, so plans cannot be bought. Add <code>MIDTRANS_SERVER_KEY</code> to the environment.</Notice>}
      <Card className="mb-8">
        <div className="flex flex-wrap items-start justify-between gap-5"><div><p className="text-sm text-muted">Current plan</p><p className="mt-1 text-2xl font-semibold">{plan.name}</p>
          <p className="mt-2 max-w-prose text-sm text-muted">{!current ? `${ctx.usage.transactions} of ${plan.max_transactions_per_month ?? "unlimited"} transactions used this month in ${ctx.business.name}.` : current.cancel_at_period_end ? `Cancelled. You keep every ${plan.name} feature until ${ends}, then move to Free.` : next ? `Active until ${ends}. Your next payment will be for the ${next.name} plan.` : `Active until ${ends}. Plans do not renew by themselves; we remind you a week before.`}{plan.ai_monthly_quota > 0 && ` ${ai_used} of ${plan.ai_monthly_quota} AI questions used this month.`}</p></div>
          {current && <div className="flex flex-wrap gap-2">{current.cancel_at_period_end || next ? <ScheduleButton plan={plan.code} label={`Keep ${plan.name}`} title={`Keep the ${plan.name} plan?`} body={`Your planned change is removed. The plan stays active until ${ends} and can be renewed.`} confirm={`Keep ${plan.name}`} /> : <ScheduleButton plan="free" label="Cancel plan" danger title={`Cancel the ${plan.name} plan?`} body={`You keep all features until ${ends}. After that you move to Free. Your records stay, but paid features pause and team members lose access.`} confirm="Cancel plan" />}
            <LinkButton size="sm" href={`/b/${bid}/subscription/checkout?plan=${next?.code ?? plan.code}`}>Renew for a month</LinkButton></div>}</div>
      </Card>
      <PlanCards plans={plans ?? []} current={plan.code} action={(p) => p.code === plan.code ? <span className={buttonDisabled}>Current plan</span> : p.price > plan.price ? <LinkButton href={`/b/${bid}/subscription/checkout?plan=${p.code}`}>Upgrade to {p.name}</LinkButton>
        : current?.next_plan === p.code || (p.price === 0 && current?.cancel_at_period_end) ? <span className={buttonDisabled}>Starts after {ends}</span> : <ScheduleButton wide plan={p.code} label={`Switch to ${p.name}`} title={`Switch to ${p.name}?`} body={`You keep ${plan.name} until ${ends}. ${p.price ? `Your next payment will be ${money(p.price)} for ${p.name}.` : "After that you move to Free, with no further payments."}`} confirm={`Switch to ${p.name}`} />} />
      <h2 className="mt-10 mb-4 font-semibold">Compare plans</h2><PlanTable plans={plans ?? []} />
      <div className="mt-8 grid gap-6 grid-cols-1 xl:grid-cols-2">
        <Card flush title="Invoices">{invoices?.length ? <div className="border-t"><Table label="Invoices" head={<><Th>Invoice</Th><Th>Plan</Th><Th className="text-right">Amount</Th><Th>Status</Th></>}>{invoices.map((i) => <tr key={i.id}><Td><Link className="font-medium text-brand hover:underline" href={`/b/${bid}/subscription/invoice/${i.id}`}>{i.order_id}</Link><span className="block text-xs text-muted">{date(i.created_at)}</span></Td><Td>{i.subscription_plans?.name}</Td><Td className="num text-right whitespace-nowrap">{money(i.amount)}</Td><Td><Status value={i.status === "pending" && new Date(i.expires_at) < new Date() ? "expired" : i.status} /></Td></tr>)}</Table></div> : <EmptyState icon={ReceiptText} title="No invoices yet">Invoices appear here when you start a payment.</EmptyState>}</Card>
        <Card flush title="Subscription history">{history?.length ? <div className="border-t"><Table label="Subscription history" head={<><Th>Plan</Th><Th>Period</Th><Th>Status</Th></>}>{history.map((s) => <tr key={s.id}><Td className="font-medium">{s.subscription_plans?.name}</Td><Td className="num whitespace-nowrap">{date(s.period_start)} – {date(s.period_end)}</Td><Td><Status value={state(s)} /></Td></tr>)}</Table></div> : <EmptyState icon={ReceiptText} title="You have only used the Free plan">Paid periods will be listed here.</EmptyState>}</Card>
      </div>
    </>
  );
}
