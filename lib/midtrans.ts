import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "./env";
import { logError } from "./server";
import { serviceDb } from "./supabase/server";
import type { Tables } from "./supabase/database.types";

const key = () => process.env.MIDTRANS_SERVER_KEY ?? "";
const live = () => process.env.MIDTRANS_IS_PRODUCTION === "true";
// MIDTRANS_TEST_BASE points automated tests at a local stand-in and is ignored in production mode.
const test = () => (!live() && process.env.MIDTRANS_TEST_BASE) || "";
const snapUrl = () => `${test() || `https://app${live() ? "" : ".sandbox"}.midtrans.com`}/snap/v1/transactions`;
const statusUrl = (order: string) => `${test() || `https://api${live() ? "" : ".sandbox"}.midtrans.com`}/v2/${encodeURIComponent(order)}/status`;
const auth = () => `Basic ${Buffer.from(`${key()}:`).toString("base64")}`;
/** Checkout needs both keys: without the Supabase secret, a payment could be taken but never applied. */
export const paymentsReady = () => Boolean(key() && process.env.SUPABASE_SECRET_KEY);

export async function createSnap(invoice: Tables<"invoices">, customer: { name: string; email: string }) {
  const r = await fetch(snapUrl(), {
    method: "POST", headers: { Authorization: auth(), "Content-Type": "application/json", Accept: "application/json" }, signal: AbortSignal.timeout(15000),
    body: JSON.stringify({
      transaction_details: { order_id: invoice.order_id, gross_amount: Math.round(invoice.amount) }, customer_details: { first_name: customer.name.slice(0, 50), email: customer.email },
      item_details: [{ id: "full", name: "Finance Business Manager, full version", price: Math.round(invoice.amount), quantity: 1 }],
      expiry: { unit: "hour", duration: 23 }, callbacks: { finish: `${env.siteUrl}/billing?order=${invoice.order_id}` },
    }),
  });
  const body = (await r.json().catch(() => ({}))) as { redirect_url?: string; error_messages?: string[] };
  if (!r.ok || !body.redirect_url) throw new Error(`Midtrans ${r.status}: ${body.error_messages?.join("; ") ?? "no redirect_url"}`);
  return body.redirect_url;
}

export function validSignature(n: Record<string, unknown>) {
  if (!key()) return false;
  const want = createHash("sha512").update(`${n.order_id}${n.status_code}${n.gross_amount}${key()}`).digest();
  const got = Buffer.from(String(n.signature_key ?? ""), "hex");
  return got.length === want.length && timingSafeEqual(got, want);
}

const outcome = (status: string, fraud?: string) =>
  status === "settlement" || (status === "capture" && (!fraud || fraud === "accept")) ? "paid"
    : status === "refund" || status === "chargeback" ? "refunded"
    : status === "deny" || status === "cancel" || status === "failure" ? "failed" : status === "expire" ? "expired" : "pending";

/** Asks Midtrans what happened and applies the answer. The browser's word is never used. */
export async function syncOrder(order: string): Promise<string> {
  const admin = serviceDb();
  if (!admin || !key()) throw new Error("Payments are not configured.");
  const r = await fetch(statusUrl(order), { headers: { Authorization: auth(), Accept: "application/json" }, signal: AbortSignal.timeout(15000), cache: "no-store" });
  const s = (await r.json().catch(() => ({}))) as Record<string, string>;
  if (r.status === 404 || s.status_code === "404") return "not_started";
  if (!r.ok || !s.transaction_status || s.order_id !== order) throw new Error(`Midtrans status ${r.status}: ${s.status_message ?? "unexpected reply"}`);
  const status = outcome(s.transaction_status, s.fraud_status);
  const { data, error } = await admin.rpc("apply_invoice_payment", { p_order: order, p_status: status, p_amount: Number(s.gross_amount), p_event_key: `${order}:${s.transaction_id}:${s.transaction_status}:${s.fraud_status ?? ""}`, p_txn: s.transaction_id, p_type: s.payment_type, p_payload: s });
  if (error) throw error;
  // Money arrived that did not buy anything as expected. It shows up on /admin/health for a person to settle.
  if (["amount_mismatch", "paid_twice", "retired_plan"].includes(data)) await logError("payment", new Error(`Payment needs attention (${data}) on ${order}`));
  return data;
}
