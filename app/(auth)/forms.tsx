"use client";
import Link from "next/link";
import { useState } from "react";
import { MailCheck } from "lucide-react";
import { forgotPassword, resendVerification, resetPassword, signIn, signUp } from "@/actions/auth";
import { Field, FormError, SubmitButton, formData, useAction } from "@/components/client";
import { Button, LinkButton } from "@/components/ui";

const link = "font-medium text-brand hover:underline";

export function LoginForm({ next, linkError }: { next: string; linkError: boolean }) {
  const { pending, error, run } = useAction<never>();
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const d = formData(e.currentTarget); run(() => signIn(d)); }}>
      <h1 className="text-xl font-semibold">Log in</h1>
      {linkError && !error && <FormError error={{ error: "That link has expired or was already used. Log in, or request a new one." }} />}
      <FormError error={error} />
      <input type="hidden" name="next" value={next} />
      <Field label="Email" error={error?.fields?.email}><input className="field" name="email" type="email" autoComplete="email" required autoFocus /></Field>
      <Field label="Password"><input className="field" name="password" type="password" autoComplete="current-password" required /></Field>
      <SubmitButton pending={pending} className="w-full">Log in</SubmitButton>
      <p className="flex flex-wrap justify-between gap-2 text-sm text-muted">
        <Link className={link} href="/forgot-password">Forgot password?</Link>
        <span>New here? <Link className={link} href={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Create an account</Link></span>
      </p>
    </form>
  );
}

export function RegisterForm({ next, legal }: { next: string; legal: boolean }) {
  const [sent, setSent] = useState("");
  const { pending, error, run } = useAction<{ email: string }>((d) => setSent(d.email));
  if (sent) return <CheckEmail email={sent} />;
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const d = formData(e.currentTarget); run(() => signUp(d)); }}>
      <div><h1 className="text-xl font-semibold">Create your account</h1><p className="mt-1 text-sm text-muted">Free for one business. No card needed.</p></div>
      {!error?.fields && <FormError error={error} />}
      <input type="hidden" name="next" value={next} />
      <Field label="Full name" error={error?.fields?.full_name}><input className="field" name="full_name" autoComplete="name" required autoFocus /></Field>
      <Field label="Email" error={error?.fields?.email}><input className="field" name="email" type="email" autoComplete="email" required /></Field>
      <Field label="Password" error={error?.fields?.password} hint="At least 8 characters, with a letter and a number."><input className="field" name="password" type="password" autoComplete="new-password" required minLength={8} /></Field>
      <SubmitButton pending={pending} className="w-full">Create account</SubmitButton>
      {legal && <p className="text-center text-xs text-muted">By creating an account you agree to the <Link className={link} href="/terms" target="_blank">Terms</Link> and have read the <Link className={link} href="/privacy" target="_blank">Privacy Policy</Link>.</p>}
      <p className="text-center text-sm text-muted">Already have an account? <Link className={link} href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Log in</Link></p>
    </form>
  );
}

export function CheckEmail({ email }: { email: string }) {
  const { pending, error, run } = useAction<null>();
  return (
    <div className="text-center">
      <MailCheck className="mx-auto size-8 text-brand" strokeWidth={1.6} aria-hidden />
      <h1 className="mt-4 text-xl font-semibold">Check your email</h1>
      <p className="mt-2 text-sm text-muted">We sent a verification link to <strong className="font-medium text-ink">{email}</strong>. Open it to continue. If it is not there, look in spam.</p>
      <div className="mt-6 space-y-3"><FormError error={error} />
        <Button variant="secondary" className="w-full" disabled={pending} onClick={() => run(() => resendVerification(email))}>Send it again</Button>
        <LinkButton variant="ghost" className="w-full" href="/login">Back to log in</LinkButton></div>
    </div>
  );
}

export function ForgotForm() {
  const [done, setDone] = useState(false);
  const { pending, error, run } = useAction<null>(() => setDone(true));
  if (done) return (
    <div className="text-center"><MailCheck className="mx-auto size-8 text-brand" strokeWidth={1.6} aria-hidden /><h1 className="mt-4 text-xl font-semibold">Check your email</h1>
      <p className="mt-2 text-sm text-muted">If that address has an account, a reset link is on its way. It works for one hour.</p>
      <LinkButton variant="secondary" className="mt-6 w-full" href="/login">Back to log in</LinkButton></div>
  );
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const d = formData(e.currentTarget); run(() => forgotPassword(d)); }}>
      <div><h1 className="text-xl font-semibold">Reset your password</h1><p className="mt-1 text-sm text-muted">We will email you a link to choose a new one.</p></div>
      <FormError error={error} />
      <Field label="Email"><input className="field" name="email" type="email" autoComplete="email" required autoFocus /></Field>
      <SubmitButton pending={pending} className="w-full">Send reset link</SubmitButton>
      <p className="text-center text-sm"><Link className={link} href="/login">Back to log in</Link></p>
    </form>
  );
}

export function ResetForm() {
  const { pending, error, run } = useAction<never>();
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const d = formData(e.currentTarget); run(() => resetPassword(d)); }}>
      <h1 className="text-xl font-semibold">Choose a new password</h1>
      <FormError error={error} />
      <Field label="New password" hint="At least 8 characters, with a letter and a number."><input className="field" name="password" type="password" autoComplete="new-password" required minLength={8} autoFocus /></Field>
      <Field label="Repeat new password"><input className="field" name="confirm" type="password" autoComplete="new-password" required /></Field>
      <SubmitButton pending={pending} className="w-full">Save password</SubmitButton>
    </form>
  );
}
