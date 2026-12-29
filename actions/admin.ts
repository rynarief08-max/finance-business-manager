"use server";
import { z } from "zod";
import { fail, type Result } from "@/lib/server";
import { db } from "@/lib/supabase/server";

export async function setSuspended(user: string, suspend: boolean, reason: string): Promise<Result<null>> {
  if (suspend && !reason.trim()) return { ok: false, error: "Give a reason. The person will see it." };
  const { error } = await (await db()).rpc("admin_set_suspended", { p_user: user, p_suspend: suspend, p_reason: reason.trim() });
  return error ? fail("suspend", error) : { ok: true, data: null, message: suspend ? "Account suspended." : "Account restored." };
}
const count = z.string().regex(/^\d{0,9}$/, "Enter a whole number.").refine((v) => v !== "0", "Leave empty for unlimited.");
const Plan = z.object({ name: z.string().trim().min(1, "Enter a name.").max(40), description: z.string().trim().max(200), price: z.string().regex(/^\d{1,9}$/, "Enter a whole rupiah amount."), max_businesses: count, max_transactions_per_month: count, ai_monthly_quota: z.string().regex(/^\d{0,6}$/, "Enter a whole number."), is_active: z.enum(["true", "false"]).default("true") });
export async function updatePlan(id: string, input: Record<string, string>): Promise<Result<null>> {
  const p = Plan.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message, fields: Object.fromEntries(p.error.issues.map((i) => [String(i.path[0]), i.message])) };
  const { error } = await (await db()).rpc("admin_update_plan", { p_id: id, p: p.data });
  return error ? fail("plan", error) : { ok: true, data: null, message: "Plan saved. New prices apply to new invoices." };
}
export async function setTicketStatus(id: string, status: string): Promise<Result<null>> {
  const s = z.enum(["open", "in_progress", "resolved", "closed"]).safeParse(status);
  if (!s.success) return { ok: false, error: "Choose a status." };
  const { data, error } = await (await db()).from("support_tickets").update({ status: s.data }).eq("id", id).select("id"); // RLS: platform admins only
  if (error) return fail("ticket-status", error);
  return data.length ? { ok: true, data: null, message: "Status updated." } : { ok: false, error: "You do not have permission to do this." };
}
