"use client";
import { ExternalLink, Loader2 } from "lucide-react";
import { checkPayment, schedulePlan, startCheckout } from "@/actions/billing";
import { ConfirmButton, FormError, useAction } from "@/components/client";
import { Button } from "@/components/ui";

export function PayButton({ plan, disabled }: { plan: string; disabled: boolean }) {
  const { pending, error, run } = useAction<never>();
  return <div className="space-y-3"><FormError error={error} /><Button className="w-full" disabled={pending || disabled} onClick={() => run(() => startCheckout(plan))}>{pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ExternalLink className="size-4" aria-hidden />}Continue to payment</Button></div>;
}
export function CheckButton({ order }: { order: string }) {
  const { pending, run } = useAction<string>();
  return <Button variant="secondary" size="sm" disabled={pending} onClick={() => run(() => checkPayment(order), false)}>{pending ? "Checking…" : "Check payment"}</Button>;
}
export function ScheduleButton({ plan, label, title, body, confirm, danger = false, wide }: { plan: string; label: string; title: string; body: string; confirm: string; danger?: boolean; wide?: boolean }) {
  return <span className={wide ? "block [&>button]:w-full" : ""}><ConfirmButton size={wide ? "md" : "sm"} danger={danger} title={title} body={body} confirm={confirm} action={schedulePlan.bind(null, plan)}>{label}</ConfirmButton></span>;
}
