"use client";
import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { archiveAccount, saveAccount } from "@/actions/books";
import { label } from "@/lib/format";
import { ConfirmButton, Dialog, Field, FormError, MoneyInput, SubmitButton, formData, useAction } from "./client";
import { Button } from "./ui";

type Account = { id: string; name: string; type: string; institution: string | null; account_number: string | null; opening_balance: number; opening_date: string };
export function AccountButton({ bid, currency, today, account }: { bid: string; currency: string; today: string; account?: Account }) {
  const [open, setOpen] = useState(false);
  const { pending, error, run } = useAction<string>(() => setOpen(false));
  const fe = error?.fields;
  return (
    <>
      <Button size={account ? "sm" : "md"} variant={account ? "secondary" : "primary"} onClick={() => setOpen(true)}>{account ? <Pencil className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}{account ? "Edit" : "Add account"}</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={account ? "Edit account" : "Add a cash account"}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const d = formData(e.currentTarget); run(() => saveAccount(bid, account?.id ?? null, d)); }}>
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
            <Field label="Account name" error={fe?.name} className="sm:col-span-2"><input className="field" name="name" required maxLength={80} defaultValue={account?.name} placeholder="For example BCA business" autoFocus /></Field>
            <Field label="Type"><select className="field" name="type" defaultValue={account?.type ?? "bank"}>{["cash", "bank", "ewallet", "other"].map((t) => <option key={t} value={t}>{label(t)}</option>)}</select></Field>
            <Field label="Bank or provider" optional><input className="field" name="institution" maxLength={80} defaultValue={account?.institution ?? ""} /></Field>
            <Field label="Account number" optional className="sm:col-span-2"><input className="field" name="account_number" inputMode="numeric" maxLength={40} defaultValue={account?.account_number ?? ""} /></Field>
            <Field label="Opening balance" error={fe?.opening_balance} hint="Not counted as income."><MoneyInput name="opening_balance" currency={currency} allowNegative defaultValue={account?.opening_balance ?? ""} placeholder="0" /></Field>
            <Field label="Opening date" error={fe?.opening_date}><input className="field" type="date" name="opening_date" required max={today} defaultValue={account?.opening_date ?? today} /></Field>
          </div>
          {!fe && <FormError error={error} />}
          <div className="flex justify-end gap-2 border-t pt-4"><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><SubmitButton pending={pending}>{account ? "Save changes" : "Add account"}</SubmitButton></div>
        </form>
      </Dialog>
    </>
  );
}
export function ArchiveButton({ id, archived }: { id: string; archived: boolean }) {
  return <ConfirmButton variant="ghost" danger={false} title={archived ? "Restore this account?" : "Archive this account?"} body={archived ? "It becomes available for new transactions again." : "Its history stays, but it can no longer be used for new transactions. The balance must be zero."} confirm={archived ? "Restore" : "Archive"} action={archiveAccount.bind(null, id, !archived)}>{archived ? "Restore" : "Archive"}</ConfirmButton>;
}
