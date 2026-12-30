import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PrintButton } from "@/components/report-controls";
import { Detail, Logo, Status } from "@/components/ui";
import { getContext } from "@/lib/context";
import { date, label, money } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import { CheckButton } from "../../actions";
export const metadata = { title: "Invoice" };
export default async function Page({ params }: { params: Promise<{ bid: string; id: string }> }) {
  const { bid, id } = await params;
  const ctx = await getContext(bid, "billing.manage");
  const { data: i } = await (await db()).from("invoices").select("*, subscription_plans(code,name), profiles(full_name,email), subscriptions(period_start,period_end)").eq("id", id).eq("user_id", ctx.business.owner_id).maybeSingle();
  if (!i) notFound();
  const stale = i.status === "pending" && new Date(i.expires_at) < new Date();
  return (
    <div className="mx-auto max-w-2xl">
      <div className="no-print mb-4 flex items-center justify-between"><Link href={`/b/${bid}/subscription`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="size-4" aria-hidden />Full version</Link><PrintButton /></div>
      <article className="card p-6 sm:p-8"><header className="flex flex-wrap items-start justify-between gap-4 border-b pb-6"><Logo /><div className="sm:text-right"><h1 className="font-semibold">Invoice {i.order_id}</h1><p className="mt-1.5"><Status value={stale ? "expired" : i.status} /></p></div></header>
        <div className="mt-4"><Detail rows={[["Billed to", <>{i.profiles?.full_name}<br />{i.profiles?.email}<br />{ctx.business.name}</>], ["Issued", date(i.created_at, undefined, true)], ["Paid", i.paid_at ? date(i.paid_at, undefined, true) : "Not paid"], ...(i.payment_type ? [["Payment method", label(i.payment_type)] as [string, string]] : []), ...(i.subscriptions?.period_end ? [["Period", `${date(i.subscriptions.period_start)} – ${date(i.subscriptions.period_end)}`] as [string, string]] : [])]} /></div>
        <dl className="mt-6 divide-y border-y text-sm"><div className="flex justify-between py-3"><dt>{i.subscription_plans?.code === "full" ? `${i.subscription_plans.name}, one-time payment` : `${i.subscription_plans?.name} plan, one month`}</dt><dd className="num">{money(i.plan_price)}</dd></div>{i.credit > 0 && <div className="flex justify-between py-3"><dt>Credit for unused time</dt><dd className="num">−{money(i.credit)}</dd></div>}<div className="flex justify-between py-3 text-base font-semibold"><dt>Total</dt><dd className="num">{money(i.amount)}</dd></div></dl>
        {i.status === "pending" && !stale && <div className="no-print mt-5 flex gap-2">{i.redirect_url && <a className="inline-flex min-h-9 items-center rounded-lg bg-navy px-3 text-sm font-medium text-white hover:bg-navy-soft" href={i.redirect_url}>Pay now</a>}<CheckButton order={i.order_id} /></div>}
      </article>
    </div>
  );
}
