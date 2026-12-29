"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { env } from "@/lib/env";
import { sendInvitation } from "@/lib/email";
import { modules as moduleNames } from "@/lib/format";
import { fail, withinLimit, type Result } from "@/lib/server";
import { db, getUser } from "@/lib/supabase/server";

type Input = Record<string, string>;
const text = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`).default("");
const bad = (e: z.ZodError): Result<never> => ({ ok: false, error: e.issues[0].message, fields: Object.fromEntries(e.issues.map((i) => [String(i.path[0]), i.message])) });
const denied: Result<never> = { ok: false, error: "You do not have permission to do this." };

const Business = z.object({
  name: z.string().trim().min(1, "Business name is required.").max(120), category: z.string().trim().min(1, "Choose a category.").max(60), business_type: z.string().trim().min(1, "Choose a business type.").max(60),
  address: text(500), phone: z.string().trim().max(30).regex(/^[+\d\s()-]*$/, "Enter a valid phone number.").default(""),
  currency: z.enum(["IDR", "USD", "SGD", "MYR", "EUR", "AUD"]).default("IDR"), timezone: z.enum(["Asia/Jakarta", "Asia/Makassar", "Asia/Jayapura"]).default("Asia/Jakarta"),
});
export async function createBusiness(input: Input): Promise<Result<string>> {
  const p = Business.safeParse(input); if (!p.success) return bad(p.error);
  const { data, error } = await (await db()).rpc("create_business", { p: p.data });
  return error ? fail("create-business", error) : { ok: true, data };
}
export async function updateBusiness(bid: string, input: Input): Promise<Result<null>> {
  const p = Business.extend({ email: z.union([z.literal(""), z.email("Enter a valid email address.")]).default(""), tax_id: text(40), accounting_basis: z.enum(["cash", "accrual"]), monthly_profit_target: z.string().regex(/^(\d{1,13}(\.\d{1,2})?)?$/, "Enter an amount.").default("") }).safeParse(input);
  if (!p.success) return bad(p.error);
  const d = p.data;
  const { data, error } = await (await db()).from("businesses").update({ ...d, address: d.address || null, phone: d.phone || null, email: d.email || null, tax_id: d.tax_id || null, monthly_profit_target: d.monthly_profit_target ? Number(d.monthly_profit_target) : null }).eq("id", bid).select("id");
  if (error) return fail("update-business", error);
  return data.length ? { ok: true, data: null, message: "Settings saved." } : denied;
}
export async function finishOnboarding(bid: string): Promise<Result<null>> {
  const { error } = await (await db()).from("businesses").update({ onboarding_completed: true }).eq("id", bid);
  return error ? fail("onboarding", error) : { ok: true, data: null };
}
export async function createDemo(): Promise<Result<string>> {
  const { data, error } = await (await db()).rpc("create_demo_workspace");
  if (error) return fail("demo", error);
  redirect(`/b/${data}/dashboard`);
}
export async function deleteBusiness(bid: string, name: string): Promise<Result<null>> {
  const { error } = await (await db()).rpc("delete_business", { p_business: bid, p_name: name });
  if (error) return fail("delete-business", error);
  redirect("/home");
}
export async function saveBranch(bid: string, id: string | null, input: Input): Promise<Result<null>> {
  const p = z.object({ name: z.string().trim().min(1, "Enter a branch name.").max(80), address: text(500), is_active: z.enum(["true", "false"]).default("true") }).safeParse(input);
  if (!p.success) return bad(p.error);
  const table = (await db()).from("branches");
  const { data, error } = id ? await table.update({ name: p.data.name, address: p.data.address || null, is_active: p.data.is_active === "true" }).eq("id", id).eq("business_id", bid).select("id") : await table.insert({ business_id: bid, name: p.data.name, address: p.data.address || null }).select("id");
  if (error) return fail("branch", error);
  return data.length ? { ok: true, data: null, message: "Branch saved." } : denied;
}

// ---------------------------------------------------------------- team
const role = z.enum(["admin", "accountant", "cashier", "viewer"]);
const modules = z.array(z.enum(moduleNames)).min(1, "Choose at least one module.").nullable();
export async function inviteMember(bid: string, input: { email: string; role: string; modules: string[] | null }): Promise<Result<{ link: string; emailed: boolean }>> {
  const p = z.object({ email: z.email("Enter a valid email address.").trim(), role, modules }).safeParse(input);
  if (!p.success) return bad(p.error);
  const user = await getUser();
  if (!user || !(await withinLimit(`invite:${user.id}`, 30, 3600))) return { ok: false, error: "Too many invitations. Please wait and try again." };
  const client = await db();
  const { data, error } = await client.rpc("invite_member", { p_business: bid, p_email: p.data.email, p_role: p.data.role, p_modules: p.data.modules as string[] });
  if (error) return fail("invite", error);
  const { data: b } = await client.from("businesses").select("name").eq("id", bid).single();
  const link = `${env.siteUrl}/invite/${data}`;
  return { ok: true, data: { link, emailed: await sendInvitation(p.data.email, b?.name ?? "a business", p.data.role, link) } };
}
export async function revokeInvitation(id: string): Promise<Result<null>> {
  const { error } = await (await db()).rpc("revoke_invitation", { p_id: id });
  return error ? fail("revoke", error) : { ok: true, data: null, message: "Invitation cancelled." };
}
export async function acceptInvitation(id: string): Promise<Result<null>> {
  const { data, error } = await (await db()).rpc("accept_invitation", { p_id: id });
  if (error) return fail("accept", error);
  const { loadContext, homePath } = await import("@/lib/context");
  const ctx = await loadContext(data);
  redirect(ctx ? homePath(ctx) : "/home");
}
export async function updateMember(id: string, input: { role: string; modules: string[] | null; branch_id: string | null }): Promise<Result<null>> {
  const p = z.object({ role, modules, branch_id: z.uuid().nullable() }).safeParse(input);
  if (!p.success) return bad(p.error);
  const { error } = await (await db()).rpc("update_member", { p_id: id, p_role: p.data.role, p_modules: p.data.modules as string[], p_branch: p.data.branch_id as string });
  return error ? fail("update-member", error) : { ok: true, data: null, message: "Access updated." };
}
export async function removeMember(id: string, self = false): Promise<Result<null>> {
  const { error } = await (await db()).rpc("remove_member", { p_id: id });
  if (error) return fail("remove-member", error);
  if (self) redirect("/home");
  return { ok: true, data: null, message: "Removed from the team." };
}

// ---------------------------------------------------------------- notifications and support
export async function markRead(ids: string[] | "all"): Promise<Result<null>> {
  const user = await getUser(); if (!user) return denied;
  let q = (await db()).from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
  if (ids !== "all") q = q.in("id", ids.slice(0, 100));
  const { error } = await q;
  return error ? fail("notifications", error) : { ok: true, data: null };
}
export async function createTicket(bid: string, input: Input): Promise<Result<string>> {
  const p = z.object({ subject: z.string().trim().min(3, "Enter a short subject.").max(150), category: z.enum(["general", "billing", "technical", "feature"]), body: z.string().trim().min(1, "Describe what you need.").max(5000) }).safeParse(input);
  if (!p.success) return bad(p.error);
  const { data, error } = await (await db()).rpc("create_ticket", { p_business: bid, p_subject: p.data.subject, p_category: p.data.category, p_body: p.data.body });
  return error ? fail("ticket", error) : { ok: true, data, message: "Ticket sent. Replies appear here and in your notifications." };
}
export async function replyTicket(id: string, body: string): Promise<Result<null>> {
  if (!body.trim()) return { ok: false, error: "Write a message first." };
  const { error } = await (await db()).rpc("reply_ticket", { p_ticket: id, p_body: body.slice(0, 5000) });
  return error ? fail("ticket-reply", error) : { ok: true, data: null, message: "Reply sent." };
}
