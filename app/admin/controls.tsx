"use client";
import { useState } from "react";
import { setSuspended, setTicketStatus, updatePlan } from "@/actions/admin";
import { Dialog, Field, FormError, MoneyInput, SubmitButton, formData, useAction } from "@/components/client";
import { Button } from "@/components/ui";
import type { Plan } from "@/lib/plans";

export function Suspend({ id, email, suspended }: { id: string; email: string; suspended: boolean }) {
  const [open, setOpen] = useState(false), [reason, setReason] = useState("");
  const { pending, error, run } = useAction<null>(() => setOpen(false));
  if (suspended) return <Button variant="secondary" size="sm" disabled={pending} onClick={() => run(() => setSuspended(id, false, ""), false)}>Restore</Button>;
  return <><Button variant="ghost" size="sm" onClick={() => setOpen(true)}>Suspend</Button><Dialog open={open} onClose={() => setOpen(false)} title={`Suspend ${email}?`}><form className="space-y-4 text-left whitespace-normal" onSubmit={(e) => { e.preventDefault(); run(() => setSuspended(id, true, reason)); }}><p className="text-sm text-muted">They and the employees of their businesses lose access until you restore the account. Nothing is deleted.</p><Field label="Reason, shown to the person"><textarea className="field" rows={3} required maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} /></Field><FormError error={error} /><div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><SubmitButton variant="danger" pending={pending}>Suspend account</SubmitButton></div></form></Dialog></>;
}
export function TicketStatus({ id, status }: { id: string; status: string }) {
  const { pending, run } = useAction<null>();
  return <Field label="Status"><select className="field" disabled={pending} defaultValue={status} onChange={(e) => { const v = e.target.value; run(() => setTicketStatus(id, v), false); }}><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select></Field>;
}
export function PlanForm({ plan: p }: { plan: Plan }) {
  const { pending, error, run } = useAction<null>(), e = error?.fields, free = p.code === "free";
  return <form className="grid gap-4 grid-cols-1 sm:grid-cols-2" onSubmit={(ev) => { ev.preventDefault(); const d = formData(ev.currentTarget); run(() => updatePlan(p.id, d)); }}>
    <Field label={free ? "Label" : "Name"} error={e?.name}><input className="field" name="name" required defaultValue={p.name} /></Field>
    {free ? <input type="hidden" name="price" value="0" /> : <Field label="Price, paid once" error={e?.price}><MoneyInput name="price" defaultValue={p.price} required /></Field>}
    <Field label="Description" className="sm:col-span-2" error={e?.description}><input className="field" name="description" maxLength={200} defaultValue={p.description} /></Field>
    <Field label="Businesses" hint="Empty means unlimited." error={e?.max_businesses}><input className="field num" name="max_businesses" inputMode="numeric" defaultValue={p.max_businesses ?? ""} /></Field>
    <Field label="Transactions per month" hint="Empty means unlimited." error={e?.max_transactions_per_month}><input className="field num" name="max_transactions_per_month" inputMode="numeric" defaultValue={p.max_transactions_per_month ?? ""} /></Field>
    <Field label="AI questions per month" error={e?.ai_monthly_quota}><input className="field num" name="ai_monthly_quota" inputMode="numeric" defaultValue={p.ai_monthly_quota} /></Field>
    {!free && <Field label="Sales"><select className="field" name="is_active" defaultValue={String(p.is_active)}><option value="true">For sale</option><option value="false">Not for sale</option></select></Field>}
    <div className="space-y-3 sm:col-span-2">{!e && <FormError error={error} />}<SubmitButton size="sm" pending={pending}>{free ? "Save free limits" : "Save full version"}</SubmitButton></div>
  </form>;
}
