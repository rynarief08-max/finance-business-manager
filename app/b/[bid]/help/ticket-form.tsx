"use client";
import { useState } from "react";
import { createTicket } from "@/actions/business";
import { Dialog, Field, FormError, SubmitButton, formData, useAction } from "@/components/client";
import { Button } from "@/components/ui";
export function TicketButton({ bid }: { bid: string }) {
  const [open, setOpen] = useState(false);
  const { pending, error, run } = useAction<string>(() => setOpen(false));
  return <><Button onClick={() => setOpen(true)}>Contact support</Button><Dialog open={open} onClose={() => setOpen(false)} title="Contact support"><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const d = formData(e.currentTarget); run(() => createTicket(bid, d)); }}>
    <Field label="Subject" error={error?.fields?.subject}><input className="field" name="subject" required minLength={3} maxLength={150} /></Field>
    <Field label="Topic"><select className="field" name="category"><option value="general">General</option><option value="technical">Technical</option><option value="billing">Billing</option><option value="feature">Feature request</option></select></Field>
    <Field label="Message" error={error?.fields?.body}><textarea className="field" name="body" rows={6} required maxLength={5000} /></Field>
    {!error?.fields && <FormError error={error} />}<div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><SubmitButton pending={pending}>Send</SubmitButton></div>
  </form></Dialog></>;
}
