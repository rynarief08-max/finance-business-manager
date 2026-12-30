"use client";
import { useRef } from "react";
import { changePassword, updateProfile } from "@/actions/auth";
import { removeMember } from "@/actions/business";
import { ConfirmButton, Field, FormError, SubmitButton, formData, useAction } from "@/components/client";

export function Profile({ name, phone }: { name: string; phone: string }) {
  const { pending, error, run } = useAction<null>();
  return <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const d = formData(e.currentTarget); run(() => updateProfile(d)); }}><div className="grid gap-4 grid-cols-1 sm:grid-cols-2"><Field label="Full name"><input className="field" name="full_name" required defaultValue={name} autoComplete="name" /></Field><Field label="Phone number" optional><input className="field" name="phone" type="tel" maxLength={30} defaultValue={phone} autoComplete="tel" /></Field></div><FormError error={error} /><SubmitButton pending={pending}>Save profile</SubmitButton></form>;
}
export function Password() {
  const form = useRef<HTMLFormElement>(null);
  const { pending, error, run } = useAction<null>(() => form.current?.reset());
  return <form ref={form} className="space-y-4" onSubmit={(e) => { e.preventDefault(); const d = formData(e.currentTarget); run(() => changePassword(d)); }}><Field label="Current password"><input className="field" type="password" name="current" required autoComplete="current-password" /></Field><div className="grid gap-4 grid-cols-1 sm:grid-cols-2"><Field label="New password" hint="At least 8 characters."><input className="field" type="password" name="password" required minLength={8} autoComplete="new-password" /></Field><Field label="Repeat new password"><input className="field" type="password" name="confirm" required autoComplete="new-password" /></Field></div><FormError error={error} /><SubmitButton pending={pending}>Change password</SubmitButton></form>;
}
export const Leave = ({ id, name }: { id: string; name: string }) => <ConfirmButton title={`Leave ${name}?`} body="You lose access straight away. Only the owner can invite you again." confirm="Leave business" action={removeMember.bind(null, id, true)}>Leave</ConfirmButton>;
