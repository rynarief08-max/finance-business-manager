"use client";
import { useRef, useState } from "react";
import { HandCoins, Pencil, Plus } from "lucide-react";
import { recordPayment, saveDebt, type DebtKind } from "@/actions/books";
import { label, money, paymentMethods } from "@/lib/format";
import type { FormOptions } from "@/lib/options";
import { addDays } from "@/lib/range";
import { Dialog, Field, FormError, MoneyInput, SubmitButton, formData, useAction } from "./client";
import { Button } from "./ui";

export type DebtRow = { id: string; contact_name: string; number: string; total_amount: number; remaining: number; issue_date: string; due_date: string; category_id: string; notes: string | null; branch_id: string | null };
export function DebtButton({ kind, options: o, row }: { kind: DebtKind; options: FormOptions; row?: DebtRow }) {
  const [open, setOpen] = useState(false);
  const ar = kind === "receivable";
  return (
    <>
      <Button size={row ? "sm" : "md"} variant={row ? "secondary" : "primary"} onClick={() => setOpen(true)}>{row ? <Pencil className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}{row ? "Edit" : ar ? "Add receivable" : "Add bill"}</Button>
      <Dialog open={open} onClose={() => setOpen(false)} wide title={row ? `Edit ${row.number}` : ar ? "Add receivable" : "Add bill"}><DebtForm kind={kind} o={o} row={row} close={() => setOpen(false)} /></Dialog>
    </>
  );
}
function DebtForm({ kind, o, row, close }: { kind: DebtKind; o: FormOptions; row?: DebtRow; close: () => void }) {
  const ar = kind === "receivable";
  const key = useRef(crypto.randomUUID());
  const { pending, error, run } = useAction<string>(close);
  const fe = error?.fields;
  const cats = o.categories.filter((c) => c.kind === (ar ? "income" : "expense") && (c.is_active || c.id === row?.category_id));
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const d = formData(e.currentTarget); run(() => saveDebt(kind, o.bid, row?.id ?? null, d, key.current)); }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={ar ? "Customer" : "Supplier"} error={fe?.contact_name}><input className="field" name="contact_name" required maxLength={120} list="debt-parties" defaultValue={row?.contact_name} autoFocus /><datalist id="debt-parties">{(ar ? o.customers : o.suppliers).map((n) => <option key={n} value={n} />)}</datalist></Field>
        <Field label={ar ? "Invoice number" : "Bill number"} optional hint={row ? undefined : "Created for you when left empty."}><input className="field" name="number" maxLength={60} defaultValue={row?.number} /></Field>
        <Field label="Total amount" error={fe?.total_amount}><MoneyInput name="total_amount" currency={o.currency} required defaultValue={row?.total_amount} placeholder="0" /></Field>
        <Field label="Category" error={fe?.category_id} hint={ar ? "Used when the money arrives." : "Used when the bill is paid."}><select className="field" name="category_id" required defaultValue={row?.category_id ?? ""}><option value="" disabled>Choose one</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Issue date"><input className="field" type="date" name="issue_date" required defaultValue={row?.issue_date ?? o.today} /></Field>
        <Field label="Due date" error={fe?.due_date}><input className="field" type="date" name="due_date" required defaultValue={row?.due_date ?? addDays(o.today, 30)} /></Field>
        {o.branches.length > 0 && <Field label="Branch" optional><select className="field" name="branch_id" defaultValue={row?.branch_id ?? ""}><option value="">No branch</option>{o.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>}
        <Field label="Notes" optional className="sm:col-span-2"><textarea className="field" name="notes" rows={2} maxLength={2000} defaultValue={row?.notes ?? ""} /></Field>
      </div>
      <p className="text-sm text-muted">Your cash balance changes only when you record a payment.</p>
      {!fe && <FormError error={error} bid={o.bid} />}
      <div className="flex justify-end gap-2 border-t pt-4"><Button variant="secondary" onClick={close}>Cancel</Button><SubmitButton pending={pending}>{row ? "Save changes" : ar ? "Save receivable" : "Save bill"}</SubmitButton></div>
    </form>
  );
}
export function PaymentButton({ kind, options: o, row }: { kind: DebtKind; options: FormOptions; row: DebtRow }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}><HandCoins className="size-4" aria-hidden />Record payment</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={`Record payment for ${row.number}`}><PaymentForm kind={kind} o={o} row={row} close={() => setOpen(false)} /></Dialog>
    </>
  );
}
function PaymentForm({ kind, o, row, close }: { kind: DebtKind; o: FormOptions; row: DebtRow; close: () => void }) {
  const key = useRef(crypto.randomUUID());
  const { pending, error, run } = useAction<string>(close);
  if (!o.accounts.length) return <p className="text-sm text-muted">Add a cash account first, so there is somewhere to record the money.</p>;
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const d = formData(e.currentTarget); run(() => recordPayment(kind, row.id, d, key.current)); }}>
      <p className="text-sm text-muted">{money(row.remaining, o.currency)} is still {kind === "receivable" ? "owed by" : "owed to"} {row.contact_name}. Enter less for a partial payment.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Amount" error={error?.fields?.amount}><MoneyInput name="amount" currency={o.currency} required defaultValue={row.remaining} autoFocus /></Field>
        <Field label="Date"><input className="field" type="date" name="payment_date" required min={row.issue_date} max={o.today} defaultValue={o.today} /></Field>
        <Field label={kind === "receivable" ? "Received in" : "Paid from"}><select className="field" name="account_id">{o.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
        <Field label="Payment method"><select className="field" name="payment_method" defaultValue="bank_transfer">{paymentMethods.map((m) => <option key={m} value={m}>{label(m)}</option>)}</select></Field>
        <Field label="Notes" optional className="sm:col-span-2"><input className="field" name="notes" maxLength={2000} /></Field>
      </div>
      {!error?.fields && <FormError error={error} bid={o.bid} />}
      <div className="flex justify-end gap-2 border-t pt-4"><Button variant="secondary" onClick={close}>Cancel</Button><SubmitButton pending={pending}>Record payment</SubmitButton></div>
    </form>
  );
}
