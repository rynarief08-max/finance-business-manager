"use client";
import { useRef, useState } from "react";
import { ArrowLeftRight, Paperclip, Pencil, Plus } from "lucide-react";
import { saveTransaction } from "@/actions/books";
import { label, paymentMethods } from "@/lib/format";
import type { FormOptions } from "@/lib/options";
import { Dialog, Field, FormError, MoneyInput, SubmitButton, formData, useAction, useToast } from "./client";
import { Button } from "./ui";

export type Entry = { id: string; type: string; transaction_date: string; category_id: string | null; description: string; amount: number; payment_method: string; account_id: string; to_account_id: string | null; party_name: string | null; reference: string | null; notes: string | null; branch_id: string | null; account_name?: string | null; to_account_name?: string | null; branch_name?: string | null };
type Kind = "income" | "expense" | "transfer";

/** Keeps the entry's branch when it is closed, or when the plan no longer shows branches. */
export function BranchField({ branches, id, name }: { branches: { id: string; name: string }[]; id?: string | null; name?: string | null }) {
  if (!branches.length) return id ? <input type="hidden" name="branch_id" value={id} /> : null;
  return <Field label="Branch" optional><select className="field" name="branch_id" defaultValue={id ?? ""}><option value="">No branch</option>{id && !branches.some((b) => b.id === id) && <option value={id}>{name ?? "Current branch"} (closed)</option>}{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>;
}

export async function upload(kind: "transaction" | "asset" | "avatar" | "logo", id: string, file: File): Promise<string | null> {
  const body = new FormData(); body.set("kind", kind); body.set("id", id); body.set("file", file);
  try {
    const r = await fetch("/api/upload", { method: "POST", body });
    return r.ok ? null : ((await r.json().catch(() => null))?.error ?? "The file could not be uploaded.");
  } catch { return "The file could not be uploaded."; }
}

export function TransactionButton({ kind, options, entry, variant = "primary", from }: { kind: Kind; options: FormOptions; entry?: Entry; variant?: "primary" | "secondary"; from?: string }) {
  const [open, setOpen] = useState(false);
  const Icon = entry ? Pencil : kind === "transfer" ? ArrowLeftRight : Plus;
  const text = entry ? "Edit" : kind === "transfer" ? "Transfer" : `Add ${kind}`;
  return (
    <>
      <Button variant={variant} size={entry ? "sm" : "md"} onClick={() => setOpen(true)}><Icon className="size-4" aria-hidden />{text}</Button>
      <Dialog open={open} onClose={() => setOpen(false)} wide title={entry ? `Edit ${kind}` : kind === "transfer" ? "Transfer between accounts" : `Add ${kind}`}>
        <Form kind={kind} options={options} entry={entry} from={from} close={() => setOpen(false)} />
      </Dialog>
    </>
  );
}

function Form({ kind, options: o, entry, from, close }: { kind: Kind; options: FormOptions; entry?: Entry; from?: string; close: () => void }) {
  const key = useRef(crypto.randomUUID());
  const file = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const toast = useToast();
  const { pending, error, run } = useAction<string>(async (id) => {
    const f = file.current?.files?.[0];
    if (f) { const e = await upload("transaction", id, f); if (e) toast(`Saved, but the attachment was not: ${e}`, "bad"); }
    close();
  });
  const transfer = kind === "transfer";
  const cats = o.categories.filter((c) => c.kind === kind && (c.is_active || c.id === entry?.category_id));
  if (!o.accounts.length) return <p className="text-sm text-muted">Add a cash account first, so there is somewhere to record the money.</p>;
  if (transfer && o.accounts.length < 2) return <p className="text-sm text-muted">Transfers need at least two active accounts.</p>;
  const fe = error?.fields;
  // An archived account stays selected while editing; the server then explains that it must be restored first.
  const accounts = (id?: string | null, name?: string | null) => (id && !o.accounts.some((a) => a.id === id) ? [{ id, name: `${name ?? "Account"} (archived)` }, ...o.accounts] : o.accounts);
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const d = formData(e.currentTarget); run(() => saveTransaction(o.bid, entry?.id ?? null, { ...d, type: kind }, key.current)); }}>
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
        <Field label="Amount" error={fe?.amount}><MoneyInput name="amount" currency={o.currency} defaultValue={entry?.amount} required placeholder="0" autoFocus /></Field>
        <Field label="Date" error={fe?.transaction_date}><input className="field" type="date" name="transaction_date" required max={o.today} defaultValue={entry?.transaction_date ?? o.today} /></Field>
        <Field label="Description" error={fe?.description} className="sm:col-span-2"><input className="field" name="description" required maxLength={300} defaultValue={entry?.description ?? (transfer ? "Transfer between accounts" : "")} /></Field>
        {!transfer && <Field label="Category" error={fe?.category_id}><select className="field" name="category_id" required defaultValue={entry?.category_id ?? ""}><option value="" disabled>Choose one</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>}
        <Field label={transfer ? "From account" : "Cash account"} error={fe?.account_id}><select className="field" name="account_id" required defaultValue={entry?.account_id ?? from ?? o.accounts[0].id}>{accounts(entry?.account_id, entry?.account_name).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
        {transfer && <Field label="To account" error={fe?.to_account_id}><select className="field" name="to_account_id" required defaultValue={entry?.to_account_id ?? ""}><option value="" disabled>Choose one</option>{accounts(entry?.to_account_id, entry?.to_account_name).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>}
        <Field label="Payment method"><select className="field" name="payment_method" defaultValue={entry?.payment_method ?? (transfer ? "bank_transfer" : "cash")}>{paymentMethods.map((m) => <option key={m} value={m}>{label(m)}</option>)}</select></Field>
        {!transfer && <Field label={kind === "income" ? "Customer" : "Supplier"} optional><input className="field" name="party_name" list={`${kind}-parties`} maxLength={120} defaultValue={entry?.party_name ?? ""} /><datalist id={`${kind}-parties`}>{(kind === "income" ? o.customers : o.suppliers).map((n) => <option key={n} value={n} />)}</datalist></Field>}
        <Field label="Reference number" optional><input className="field" name="reference" maxLength={80} defaultValue={entry?.reference ?? ""} /></Field>
        <BranchField branches={transfer ? [] : o.branches} id={entry?.branch_id} name={entry?.branch_name} />
        <Field label="Notes" optional className="sm:col-span-2"><textarea className="field" name="notes" rows={2} maxLength={2000} defaultValue={entry?.notes ?? ""} /></Field>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-dashed border-slate-300 px-3 text-sm text-muted hover:border-brand has-focus-visible:outline-2 has-focus-visible:outline-brand sm:col-span-2">
          <Paperclip className="size-4 shrink-0" aria-hidden /><span className="truncate">{fileName || "Attach a receipt (JPG, PNG, WebP or PDF, up to 4 MB)"}</span>
          <input ref={file} type="file" className="sr-only" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")} />
        </label>
      </div>
      {!fe && <FormError error={error} bid={o.bid} />}
      <div className="flex justify-end gap-2 border-t pt-4"><Button variant="secondary" onClick={close} disabled={pending}>Cancel</Button><SubmitButton pending={pending}>{entry ? "Save changes" : transfer ? "Transfer" : `Save ${kind}`}</SubmitButton></div>
    </form>
  );
}
