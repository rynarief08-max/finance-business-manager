"use client";
import { ExternalLink, Loader2 } from "lucide-react";
import { checkPayment, startCheckout } from "@/actions/billing";
import { FormError, useAction } from "@/components/client";
import { Button } from "@/components/ui";

export function PayButton({ disabled }: { disabled: boolean }) {
  const { pending, error, run } = useAction<never>();
  return <div className="space-y-3"><FormError error={error} /><Button className="w-full" disabled={pending || disabled} onClick={() => run(startCheckout)}>{pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ExternalLink className="size-4" aria-hidden />}Continue to payment</Button></div>;
}
export function CheckButton({ order }: { order: string }) {
  const { pending, run } = useAction<string>();
  return <Button variant="secondary" size="sm" disabled={pending} onClick={() => run(() => checkPayment(order), false)}>{pending ? "Checking…" : "Check payment"}</Button>;
}
