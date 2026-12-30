"use client";
import { useRef, useState } from "react";
import { Paperclip, Pencil, Plus } from "lucide-react";
import { saveAsset } from "@/actions/books";
import { label } from "@/lib/format";
import type { FormOptions } from "@/lib/options";
import { Dialog, Field, FormError, MoneyInput, SubmitButton, formData, useAction, useToast } from "./client";
import { upload } from "./transaction-form";
import { Button } from "./ui";

export type AssetRow = { id: string; name: string; category: string; purchase_date: string; purchase_price: number; current_value: number; condition: string; description: string | null; transaction_id: string | null };
export function AssetButton({ options: o, asset }: { options: FormOptions; asset?: AssetRow }) {
  const [open, setOpen] = useState(false);
  return (<><Button size={asset ? "sm" : "md"} variant={asset ? "secondary" : "primary"} onClick={() => setOpen(true)}>{asset ? <Pencil className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}{asset ? "Edit or revalue" : "Add asset"}</Button>
    <Dialog open={open} onClose={() => setOpen(false)} wide title={asset ? "Edit asset" : "Add asset"}><AssetForm o={o} asset={asset} close={() => setOpen(false)} /></Dialog></>);
}
function AssetForm({ o, asset, close }: { o: FormOptions; asset?: AssetRow; close: () => void }) {
  const key = useRef(crypto.randomUUID()), file = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const toast = useToast();
  const { pending, error, run } = useAction<string>(async (id) => { const f = file.current?.files?.[0]; if (f) { const e = await upload("asset", id, f); if (e) toast(`Saved, but the attachment was not: ${e}`, "bad"); } close(); });
  const fe = error?.fields;
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const d = formData(e.currentTarget); run(() => saveAsset(o.bid, asset?.id ?? null, { ...d, current_value: d.current_value || d.purchase_price }, key.current)); }}>
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
        <Field label="Asset name" error={fe?.name} className="sm:col-span-2"><input className="field" name="name" required maxLength={120} defaultValue={asset?.name} autoFocus /></Field>
        <Field label="Category"><select className="field" name="category" defaultValue={asset?.category ?? "equipment"}>{["equipment", "vehicles", "furniture", "electronics", "buildings", "other"].map((c) => <option key={c} value={c}>{c === "other" ? "Other assets" : label(c)}</option>)}</select></Field>
        <Field label="Condition"><select className="field" name="condition" defaultValue={asset?.condition ?? "new"}>{["new", "good", "fair", "poor", "broken"].map((c) => <option key={c} value={c}>{label(c)}</option>)}</select></Field>
        <Field label="Purchase date" error={fe?.purchase_date}><input className="field" type="date" name="purchase_date" required max={o.today} defaultValue={asset?.purchase_date ?? o.today} /></Field>
        <Field label="Purchase price" error={fe?.purchase_price}><MoneyInput name="purchase_price" currency={o.currency} required defaultValue={asset?.purchase_price} placeholder="0" /></Field>
        <Field label="Current estimated value" optional={!asset} error={fe?.current_value} hint={asset ? "A change is added to the asset's history." : "Uses the purchase price when empty."}><MoneyInput name="current_value" currency={o.currency} defaultValue={asset?.current_value} placeholder="0" /></Field>
        {!asset && <Field label="Paid from" hint="Recorded as an asset purchase, not an operating expense."><select className="field" name="account_id" defaultValue=""><option value="">Already owned, no payment to record</option>{o.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>}
        <Field label="Description" optional className="sm:col-span-2"><textarea className="field" name="description" rows={2} maxLength={2000} defaultValue={asset?.description ?? ""} /></Field>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-dashed border-slate-300 px-3 text-sm text-muted hover:border-brand has-focus-visible:outline-2 has-focus-visible:outline-brand sm:col-span-2"><Paperclip className="size-4 shrink-0" aria-hidden /><span className="truncate">{fileName || "Attach a photo or document (up to 4 MB)"}</span><input ref={file} type="file" className="sr-only" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")} /></label>
      </div>
      {!fe && <FormError error={error} bid={o.bid} />}
      <div className="flex justify-end gap-2 border-t pt-4"><Button variant="secondary" onClick={close}>Cancel</Button><SubmitButton pending={pending}>{asset ? "Save changes" : "Save asset"}</SubmitButton></div>
    </form>
  );
}
