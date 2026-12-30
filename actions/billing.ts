"use server";
import { redirect } from "next/navigation";
import { createSnap, paymentsReady, syncOrder } from "@/lib/midtrans";
import { fail, logError, withinLimit, type Result } from "@/lib/server";
import { db, getUser, serviceDb } from "@/lib/supabase/server";

export async function startCheckout(plan: string): Promise<Result<never>> {
  const user = await getUser(); if (!user) redirect("/login");
  if (!paymentsReady()) return { ok: false, error: "Payments are not configured on this server yet. No money was taken." };
  if (!(await withinLimit(`checkout:${user.id}`, 10, 600))) return { ok: false, error: "Too many attempts. Please wait a few minutes." };
  const client = await db();
  const { data: invoice, error } = await client.rpc("create_subscription_invoice", { p_plan: plan });
  if (error) return fail("checkout", error);
  let url = invoice.redirect_url;
  if (!url) {
    try {
      const { data: p } = await client.from("profiles").select("full_name,email").eq("id", user.id).single();
      url = await createSnap(invoice, plan, { name: p?.full_name || p!.email, email: p!.email });
      await serviceDb()!.from("invoices").update({ redirect_url: url }).eq("id", invoice.id);
    } catch (e) { await logError("checkout", e); return { ok: false, error: "The payment page could not be opened. No money was taken. Please try again." }; }
  }
  redirect(url);
}
export async function checkPayment(order: string): Promise<Result<string>> {
  const user = await getUser(); if (!user) redirect("/login");
  const { data: i } = await (await db()).from("invoices").select("status").eq("order_id", order).eq("user_id", user.id).maybeSingle();
  if (!i) return { ok: false, error: "Invoice not found." };
  if (i.status === "paid") return { ok: true, data: "paid", message: "Payment received. Your plan is active." };
  if (!(await withinLimit(`check:${user.id}`, 20, 300))) return { ok: false, error: "Please wait a moment before checking again." };
  try {
    await syncOrder(order);
    const { data: now } = await (await db()).from("invoices").select("status").eq("order_id", order).single();
    const status = now?.status ?? "pending";
    return { ok: true, data: status, message: status === "paid" ? "Payment received. Your plan is active." : status === "pending" ? "The payment has not arrived yet." : "This payment did not go through." };
  } catch (e) { await logError("check-payment", e); return { ok: false, error: "We could not check the payment. It will still update by itself once it arrives." }; }
}
export async function schedulePlan(plan: string): Promise<Result<null>> {
  const { error } = await (await db()).rpc("schedule_plan_change", { p_plan: plan });
  return error ? fail("schedule-plan", error) : { ok: true, data: null, message: "Your plan change is saved." };
}
