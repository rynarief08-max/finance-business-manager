import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Card, Notice, PageHeader } from "@/components/ui";
import { legalReady } from "@/lib/company";
import { getContext } from "@/lib/context";
import { date, money } from "@/lib/format";
import { paymentsReady } from "@/lib/midtrans";
import { highlights, type Plan } from "@/lib/plans";
import { db } from "@/lib/supabase/server";
import { PayButton } from "../actions";
export const metadata = { title: "Checkout" };

export default async function Page({ params, searchParams }: { params: Promise<{ bid: string }>; searchParams: Promise<{ plan?: string }> }) {
  const { bid } = await params, { plan: code } = await searchParams;
  const ctx = await getContext(bid, "billing.manage");
  const client = await db();
  const [{ data: plan }, { data: mine }, { data: periods }] = await Promise.all([client.from("subscription_plans").select("*").eq("code", code ?? "").eq("is_active", true).gt("price", 0).maybeSingle(), client.rpc("my_subscription"), client.from("subscriptions").select("price_paid,period_start,period_end").eq("user_id", ctx.business.owner_id).eq("status", "active").gt("period_end", new Date().toISOString())]);
  if (!plan) redirect(`/b/${bid}/subscription`);
  const { plan: now, paid_until } = mine as unknown as { plan: Plan; paid_until: string | null };
  const upgrade = now.price > 0 && plan.price > now.price, t = Date.now();
  // A preview; the database works out the exact credit when the invoice is made.
  const unused = upgrade ? Math.floor((periods ?? []).reduce((s, p) => { const a = Date.parse(p.period_start), b = Date.parse(p.period_end); return s + (p.price_paid * (b - Math.max(t, a))) / (b - a); }, 0)) : 0;
  const credit = Math.min(plan.price - 1000, unused), extraDays = Math.floor(((unused - credit) / plan.price) * 30);
  const ready = paymentsReady();
  return (
    <div className="mx-auto max-w-xl">
      <Link href={`/b/${bid}/subscription`} className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="size-4" aria-hidden />Subscription</Link>
      <PageHeader title="Checkout" />
      {!ready && <Notice tone="warn">Payments are not configured on this server yet. Nothing can be charged.</Notice>}
      <Card>
        <h2 className="text-lg font-semibold">{plan.name} plan</h2><p className="mt-1 text-sm text-muted">{highlights[plan.code]?.join(", ")}.</p>
        <dl className="mt-6 divide-y border-y text-sm">
          <div className="flex justify-between py-3"><dt>One month</dt><dd className="num">{money(plan.price)}</dd></div>
          {credit > 0 && <div className="flex justify-between py-3"><dt>Unused time on {now.name}</dt><dd className="num">−{money(credit)}</dd></div>}
          <div className="flex justify-between py-3 text-base font-semibold"><dt>Total today</dt><dd className="num">{money(plan.price - credit)}</dd></div>
        </dl>
        <p className="my-5 text-sm text-muted">{upgrade ? `Starts as soon as the payment is confirmed.${extraDays > 0 ? ` The rest of your unused time adds about ${extraDays} more days.` : ""}` : paid_until ? `Adds a month after your current period ends on ${date(paid_until)}.` : "Starts as soon as the payment is confirmed."} This is a single payment. You are not charged again unless you renew.</p>
        <PayButton plan={plan.code} disabled={!ready} />
        <p className="mt-3 text-center text-xs text-muted">You pay on Midtrans by bank transfer, QRIS, e-wallet or card.{legalReady && <> Payments are not refundable. By paying you agree to the <Link className="underline hover:text-ink" href="/terms" target="_blank">Terms</Link> and <Link className="underline hover:text-ink" href="/refunds" target="_blank">Refund Policy</Link>.</>}</p>
      </Card>
    </div>
  );
}
