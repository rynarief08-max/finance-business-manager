"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { deleteContact, saveContact } from "@/actions/books";
import { ConfirmButton, Dialog, Field, FormError, SubmitButton, formData, useAction } from "./client";
import { Button } from "./ui";

type Contact = { id: string; name: string; phone: string | null; email: string | null; address: string | null; notes: string | null };
export function ContactButton({ kind, bid, contact }: { kind: "customers" | "suppliers"; bid: string; contact?: Contact }) {
  const [open, setOpen] = useState(false);
  const { pending, error, run } = useAction<null>(() => setOpen(false));
  const one = kind === "customers" ? "customer" : "supplier";
  return (
    <>
      <Button size={contact ? "sm" : "md"} variant={contact ? "ghost" : "primary"} onClick={() => setOpen(true)}>{contact ? "Edit" : <><Plus className="size-4" aria-hidden />Add {one}</>}</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={contact ? `Edit ${one}` : `Add ${one}`}>
        <form className="space-y-4 text-left whitespace-normal" onSubmit={(e) => { e.preventDefault(); const d = formData(e.currentTarget); run(() => saveContact(kind, bid, contact?.id ?? null, d)); }}>
          <Field label="Name" error={error?.fields?.name}><input className="field" name="name" required maxLength={120} defaultValue={contact?.name} autoFocus /></Field>
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2"><Field label="Phone" optional><input className="field" name="phone" type="tel" maxLength={30} defaultValue={contact?.phone ?? ""} /></Field><Field label="Email" optional error={error?.fields?.email}><input className="field" name="email" type="email" maxLength={200} defaultValue={contact?.email ?? ""} /></Field></div>
          <Field label="Address" optional><textarea className="field" name="address" rows={2} maxLength={500} defaultValue={contact?.address ?? ""} /></Field>
          <Field label="Notes" optional><textarea className="field" name="notes" rows={2} maxLength={2000} defaultValue={contact?.notes ?? ""} /></Field>
          {!error?.fields && <FormError error={error} />}
          <div className="flex justify-end gap-2 border-t pt-4"><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><SubmitButton pending={pending}>Save {one}</SubmitButton></div>
        </form>
      </Dialog>
    </>
  );
}
export const RemoveContact = ({ kind, id, name }: { kind: "customers" | "suppliers"; id: string; name: string }) => <ConfirmButton variant="ghost" title={`Remove ${name}?`} body="They disappear from this list and from suggestions. Past records keep the name." confirm="Remove" action={deleteContact.bind(null, kind, id)}>Remove</ConfirmButton>;
