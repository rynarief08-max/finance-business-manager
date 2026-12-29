"use server";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { env } from "@/lib/env";
import { safeNext } from "@/lib/next-path";
import { clientIp, fail, logError, withinLimit, type Result } from "@/lib/server";
import { db, getUser } from "@/lib/supabase/server";

const email = z.email("Enter a valid email address.").trim().toLowerCase().max(200);
const password = z.string().min(8, "Use at least 8 characters.").max(72, "Use at most 72 characters.").regex(/[a-zA-Z]/, "Include at least one letter.").regex(/\d/, "Include at least one number.");
const invalid = (e: z.ZodError): Result<never> => ({ ok: false, error: e.issues[0].message, fields: Object.fromEntries(e.issues.map((i) => [String(i.path[0]), i.message])) });
const slowDown: Result<never> = { ok: false, error: "Too many attempts. Please wait a few minutes and try again." };
const confirmUrl = (next: string) => `${env.siteUrl}/auth/confirm?next=${encodeURIComponent(next)}`;

export async function signUp(input: Record<string, string>): Promise<Result<{ email: string }>> {
  const p = z.object({ full_name: z.string().trim().min(2, "Enter your name.").max(120), email, password }).safeParse(input);
  if (!p.success) return invalid(p.error);
  if (!(await withinLimit(`signup:${await clientIp()}`, 30, 3600))) return slowDown;
  const { data, error } = await (await db()).auth.signUp({ email: p.data.email, password: p.data.password, options: { data: { full_name: p.data.full_name }, emailRedirectTo: confirmUrl(safeNext(input.next, "/onboarding")) } });
  if (error) {
    if (error.code === "over_email_send_rate_limit") return slowDown;
    if (error.code === "weak_password") return { ok: false, error: "Choose a stronger password." };
    if (error.code !== "user_already_exists") { await logError("signup", error); return { ok: false, error: "We could not create the account. Please try again." }; }
  }
  if (data.session) redirect(safeNext(input.next, "/onboarding")); // email confirmation is switched off in this project
  // The same answer whether or not the address already has an account.
  return { ok: true, data: { email: p.data.email } };
}

export async function signIn(input: Record<string, string>): Promise<Result<never>> {
  const p = z.object({ email, password: z.string().min(1, "Enter your password.").max(200) }).safeParse(input);
  if (!p.success) return invalid(p.error);
  if (!(await withinLimit(`login:${await clientIp()}`, 30, 900)) || !(await withinLimit(`login:${p.data.email}`, 10, 900))) return slowDown;
  const { error } = await (await db()).auth.signInWithPassword(p.data);
  if (error?.code === "email_not_confirmed") redirect(`/verify-email?email=${encodeURIComponent(p.data.email)}`);
  if (error) {
    if (error.code !== "invalid_credentials") await logError("login", error);
    return { ok: false, error: error.code === "invalid_credentials" ? "Email or password is incorrect." : "We could not log you in. Please try again." };
  }
  redirect(safeNext(input.next, "/home"));
}

export async function signOut() {
  await (await db()).auth.signOut({ scope: "local" });
  redirect("/login");
}

export async function forgotPassword(input: Record<string, string>): Promise<Result<null>> {
  const p = email.safeParse(input.email);
  if (!p.success) return invalid(p.error);
  if (!(await withinLimit(`forgot:${await clientIp()}`, 10, 3600)) || !(await withinLimit(`forgot:${p.data}`, 4, 3600))) return slowDown;
  const { error } = await (await db()).auth.resetPasswordForEmail(p.data, { redirectTo: confirmUrl("/reset-password") });
  if (error) await logError("forgot-password", error);
  return { ok: true, data: null };
}

export async function resendVerification(address: string): Promise<Result<null>> {
  const p = email.safeParse(address);
  if (!p.success) return invalid(p.error);
  if (!(await withinLimit(`resend:${p.data}`, 4, 3600))) return slowDown;
  const { error } = await (await db()).auth.resend({ type: "signup", email: p.data, options: { emailRedirectTo: confirmUrl("/onboarding") } });
  if (error && error.code !== "over_email_send_rate_limit") await logError("resend-verification", error);
  return { ok: true, data: null, message: "If that address still needs verifying, a new email will arrive shortly. Only one is sent per minute, so check your spam folder before asking again." };
}

export async function resetPassword(input: Record<string, string>): Promise<Result<never>> {
  const p = z.object({ password }).safeParse(input);
  if (!p.success) return invalid(p.error);
  if (input.password !== input.confirm) return { ok: false, error: "The passwords do not match." };
  if (!(await getUser())) return { ok: false, error: "This reset link has expired. Request a new one." };
  const client = await db();
  const { error } = await client.auth.updateUser({ password: p.data.password });
  if (error) return { ok: false, error: error.code === "same_password" ? "Choose a password you have not used before." : "We could not change the password. Request a new link and try again." };
  await client.auth.signOut({ scope: "others" });
  redirect("/home");
}

export async function changePassword(input: Record<string, string>): Promise<Result<null>> {
  const user = await getUser();
  if (!user?.email) redirect("/login");
  const p = z.object({ password }).safeParse(input);
  if (!p.success) return invalid(p.error);
  if (input.password !== input.confirm) return { ok: false, error: "The new passwords do not match." };
  if (!(await withinLimit(`password:${user.id}`, 6, 900))) return slowDown;
  const check = createClient(env.supabaseUrl, env.supabaseKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: wrong } = await check.auth.signInWithPassword({ email: user.email, password: input.current ?? "" });
  if (wrong) return { ok: false, error: "Your current password is incorrect." };
  await check.auth.signOut({ scope: "local" });
  const client = await db();
  const { error } = await client.auth.updateUser({ password: p.data.password });
  if (error) return { ok: false, error: error.code === "same_password" ? "The new password must be different." : "We could not change the password. Please try again." };
  await client.auth.signOut({ scope: "others" });
  return { ok: true, data: null, message: "Password changed. Other devices were logged out." };
}

export async function updateProfile(input: Record<string, string>): Promise<Result<null>> {
  const user = await getUser();
  if (!user) redirect("/login");
  const p = z.object({ full_name: z.string().trim().min(2, "Enter your name.").max(120), phone: z.string().trim().max(30) }).safeParse(input);
  if (!p.success) return invalid(p.error);
  const { error } = await (await db()).from("profiles").update({ full_name: p.data.full_name, phone: p.data.phone || null }).eq("id", user.id);
  return error ? fail("profile", error) : { ok: true, data: null, message: "Profile saved." };
}
