"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { saveCategory, setCategoriesActive } from "@/actions/books";
import { deleteBusiness, saveBranch, updateBusiness } from "@/actions/business";
import { BusinessFields } from "@/components/business-fields";
import { Dialog, Field, FormError, MoneyInput, SubmitButton, formData, useAction } from "@/components/client";
import { Button } from "@/components/ui";
import type { Tables } from "@/lib/supabase/database.types";

export function BusinessForm({ business: b, currencyLocked }: { business: Tables<"businesses">; currencyLocked: boolean }) {
  const { pending, error, run } = useAction<null>();
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const d = formData(e.currentTarget); run(() => updateBusiness(b.id, d)); }}>
      <BusinessFields v={b} errors={error?.fields} currencyLocked={currencyLocked} />
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
        <Field label="Business email" optional error={error?.fields?.email}><input className="field" type="email" name="email" defaultValue={b.email ?? ""} /></Field>
        <Field label="Tax number (NPWP)" optional error={error?.fields?.tax_id}><input className="field" name="tax_id" maxLength={40} defaultValue={b.tax_id ?? ""} /></Field>
        <Field label="Accounting basis" hint="The default for your dashboard and reports. Cash counts money when it moves; accrual counts invoices and bills on their date."><select className="field" name="accounting_basis" defaultValue={b.accounting_basis}><option value="cash">Cash basis</option><option value="accrual">Accrual basis</option></select></Field>
        <Field label="Monthly profit target" optional hint="Used by the dashboard and the AI assistant." error={error?.fields?.monthly_profit_target}><MoneyInput name="monthly_profit_target" currency={b.currency} defaultValue={b.monthly_profit_target} /></Field>
      </div>
      {!error?.fields && <FormError error={error} />}<SubmitButton pending={pending}>Save settings</SubmitButton>
    </form>
  );
}
export function DeleteBusiness({ bid, name }: { bid: string; name: string }) {
  const [open, setOpen] = useState(false), [typed, setTyped] = useState("");
  const { pending, error, run } = useAction<null>();
  return <><Button variant="danger" onClick={() => { setTyped(""); setOpen(true); }}>Delete business</Button><Dialog open={open} onClose={() => setOpen(false)} title={`Delete ${name}?`}><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => deleteBusiness(bid, typed)); }}><p className="text-sm text-muted">Download any reports you need first. You cannot undo this yourself.</p><Field label={`Type ${name} to confirm`}><input className="field" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" /></Field><FormError error={error} /><div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setOpen(false)}>Keep it</Button><SubmitButton variant="danger" pending={pending} disabled={typed.trim() !== name}>Delete business</SubmitButton></div></form></Dialog></>;
}
const groups = { income: [["revenue", "Revenue"], ["other_income", "Other income"]], expense: [["cogs", "Cost of goods sold"], ["operating", "Operating expenses"], ["tax", "Tax"]] };
export function CategoryButton({ bid, kind, category: c }: { bid: string; kind: "income" | "expense"; category?: { id: string; name: string; statement_group: string } }) {
  const [open, setOpen] = useState(false);
  const { pending, error, run } = useAction<string>(() => setOpen(false));
  return <><Button variant={c ? "ghost" : "secondary"} size="sm" onClick={() => setOpen(true)}>{c ? "Edit" : <><Plus className="size-4" aria-hidden />Add category</>}</Button><Dialog open={open} onClose={() => setOpen(false)} title={c ? "Edit category" : `Add ${kind} category`}><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const d = formData(e.currentTarget); run(() => saveCategory(bid, c?.id ?? null, { ...d, kind })); }}>
    <Field label="Name" error={error?.fields?.name}><input className="field" name="name" required maxLength={60} defaultValue={c?.name} /></Field><Field label="Section in the income statement"><select className="field" name="statement_group" defaultValue={c?.statement_group ?? groups[kind][kind === "income" ? 0 : 1][0]}>{groups[kind].map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></Field>
    {!error?.fields && <FormError error={error} bid={bid} />}<div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><SubmitButton pending={pending}>Save</SubmitButton></div></form></Dialog></>;
}
export function ToggleCategory({ bid, id, active }: { bid: string; id: string; active: boolean }) {
  const { pending, run } = useAction<null>();
  return <Button variant="ghost" size="sm" disabled={pending} onClick={() => run(() => setCategoriesActive(bid, active ? [] : [id], active ? [id] : []), false)}>{active ? "Hide" : "Show"}</Button>;
}
export function BranchButton({ bid, branch: b }: { bid: string; branch?: { id: string; name: string; address: string | null; is_active: boolean } }) {
  const [open, setOpen] = useState(false);
  const { pending, error, run } = useAction<null>(() => setOpen(false));
  return <><Button variant={b ? "ghost" : "secondary"} size="sm" onClick={() => setOpen(true)}>{b ? "Edit" : <><Plus className="size-4" aria-hidden />Add branch</>}</Button><Dialog open={open} onClose={() => setOpen(false)} title={b ? "Edit branch" : "Add branch"}><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const d = formData(e.currentTarget); run(() => saveBranch(bid, b?.id ?? null, d)); }}>
    <Field label="Name" error={error?.fields?.name}><input className="field" name="name" required maxLength={80} defaultValue={b?.name} /></Field><Field label="Address" optional><textarea className="field" name="address" rows={2} maxLength={500} defaultValue={b?.address ?? ""} /></Field>{b && <Field label="Status"><select className="field" name="is_active" defaultValue={String(b.is_active)}><option value="true">Open</option><option value="false">Closed</option></select></Field>}
    {!error?.fields && <FormError error={error} bid={bid} />}<div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><SubmitButton pending={pending}>Save</SubmitButton></div></form></Dialog></>;
}
