import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Card, Notice, PageHeader } from "@/components/ui";
import { getContext } from "@/lib/context";
import { money } from "@/lib/format";
import { paymentsReady } from "@/lib/midtrans";
import type { Plan } from "@/lib/plans";
import { db } from "@/lib/supabase/server";
import { PayButton } from "../actions";
export const metadata = { title: "Checkout" };

export default async function Page({ params }: { params: Promise<{ bid: string }> }) {
  const { bid } = await params;
  await getContext(bid, "billing.manage");
  const client = await db();
  const [{ data: plan }, { data: mine }] = await Promise.all([client.from("subscription_plans").select("*").eq("code", "full").eq("is_active", true).maybeSingle(), client.rpc("my_purchase")]);
  if (!plan || (mine as unknown as { plan: Plan }).plan.code === "full") redirect(`/b/${bid}/subscription`);
  const ready = paymentsReady();
  return (
    <div className="mx-auto max-w-xl">
      <Link href={`/b/${bid}/subscription`} className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="size-4" aria-hidden />Full version</Link>
      <PageHeader title="Checkout" />
      {!ready && <Notice tone="warn">Payments are not configured on this server yet. Nothing can be charged.</Notice>}
      <Card>
        <h2 className="text-lg font-semibold">{plan.name}</h2><p className="mt-1 text-sm text-muted">{plan.description}.</p>
        <dl className="mt-6 divide-y border-y text-sm">
          <div className="flex justify-between py-3 text-base font-semibold"><dt>Total</dt><dd className="num">{money(plan.price)}</dd></div>
        </dl>
        <p className="my-5 text-sm text-muted">You pay once. There is no monthly fee and nothing is charged later. Every feature opens as soon as the payment is confirmed.{plan.ai_monthly_quota > 0 && ` The AI assistant answers up to ${plan.ai_monthly_quota} questions a month.`}</p>
        <PayButton disabled={!ready} />
        <p className="mt-3 text-center text-xs text-muted">You pay on Midtrans by bank transfer, QRIS, e-wallet or card.</p>
      </Card>
    </div>
  );
}
