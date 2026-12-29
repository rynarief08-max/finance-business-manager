"use server";
import { z } from "zod";
import { paymentMethods } from "@/lib/format";
import { fail, type Result } from "@/lib/server";
import { db, serviceDb } from "@/lib/supabase/server";

type Input = Record<string, string>;
const id = z.uuid("Choose an option.");
const optId = z.union([z.literal(""), z.uuid()]).optional();
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a date.");
const amount = z.string().regex(/^\d{1,13}(\.\d{1,2})?$/, "Enter an amount.").refine((v) => Number(v) > 0, "Amount must be greater than zero.");
const value = z.string().regex(/^\d{1,13}(\.\d{1,2})?$/, "Enter an amount.");
const text = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`).optional().default("");
const method = z.enum(paymentMethods).default("cash");
const check = <T extends z.ZodType>(s: T, v: unknown): { data: z.infer<T> } | { bad: Result<never> } => {
  const p = s.safeParse(v);
  return p.success ? { data: p.data } : { bad: { ok: false, error: p.error.issues[0].message, fields: Object.fromEntries(p.error.issues.map((i) => [String(i.path[0]), i.message])) } };
};
const done = <T>(data: T, message: string): Result<T> => ({ ok: true, data, message });

const Transaction = z.object({
  type: z.enum(["income", "expense", "transfer"]), transaction_date: day, amount, account_id: id, to_account_id: optId, category_id: optId,
  description: z.string().trim().min(1, "Description is required.").max(300), payment_method: method, party_name: text(120), reference: text(80), notes: text(2000), branch_id: optId,
}).refine((t) => t.type === "transfer" || t.category_id, { path: ["category_id"], message: "Choose a category." });

export async function saveTransaction(bid: string, tid: string | null, input: Input, key: string): Promise<Result<string>> {
  const c = check(Transaction, input); if ("bad" in c) return c.bad;
  const { data, error } = await (await db()).rpc("save_transaction", { p_business: bid, p_id: tid as string, p: c.data, p_key: key });
  return error ? fail("save-transaction", error) : done(data, tid ? "Changes saved." : c.data.type === "transfer" ? "Transfer recorded." : c.data.type === "income" ? "Income recorded." : "Expense recorded.");
}
export async function deleteTransaction(tid: string): Promise<Result<null>> {
  const { error } = await (await db()).rpc("delete_transaction", { p_id: tid });
  return error ? fail("delete-transaction", error) : done(null, "Transaction deleted and the balance restored.");
}
export async function deleteAttachment(aid: string): Promise<Result<null>> {
  const client = await db();
  const { data: a } = await client.from("transaction_attachments").select("id,path,business_id").eq("id", aid).maybeSingle();
  const { data: ctx } = a ? await client.rpc("business_context", { p_business: a.business_id }) : { data: null };
  const admin = serviceDb();
  if (!a || !admin || !(ctx as { permissions: string[] } | null)?.permissions.includes("tx.write")) return { ok: false, error: "You do not have permission to do this." };
  const { error } = await admin.from("transaction_attachments").delete().eq("id", a.id);
  if (error) return fail("delete-attachment", error);
  await admin.storage.from("attachments").remove([a.path]);
  return done(null, "Attachment removed.");
}

const Account = z.object({
  name: z.string().trim().min(1, "Account name is required.").max(80), type: z.enum(["cash", "bank", "ewallet", "other"]), institution: text(80), account_number: text(40),
  opening_balance: z.string().regex(/^(-?\d{1,13}(\.\d{1,2})?)?$/, "Enter an amount.").default(""), opening_date: day,
});
export async function saveAccount(bid: string, aid: string | null, input: Input): Promise<Result<string>> {
  const c = check(Account, input); if ("bad" in c) return c.bad;
  const { data, error } = await (await db()).rpc("save_account", { p_business: bid, p_id: aid as string, p: c.data });
  return error ? fail("save-account", error) : done(data, aid ? "Account updated." : "Account created.");
}
export async function archiveAccount(aid: string, archive: boolean): Promise<Result<null>> {
  const { error } = await (await db()).rpc("archive_account", { p_id: aid, p_archive: archive });
  return error ? fail("archive-account", error) : done(null, archive ? "Account archived." : "Account restored.");
}

export type DebtKind = "receivable" | "payable";
const Debt = z.object({
  contact_name: z.string().trim().min(1, "Enter a name.").max(120), number: text(60), total_amount: amount, issue_date: day, due_date: day, category_id: id, notes: text(2000), branch_id: optId,
}).refine((d) => d.due_date >= d.issue_date, { path: ["due_date"], message: "Due date cannot be before the issue date." });
export async function saveDebt(kind: DebtKind, bid: string, did: string | null, input: Input, key: string): Promise<Result<string>> {
  const c = check(Debt, input); if ("bad" in c) return c.bad;
  const { data, error } = await (await db()).rpc(kind === "receivable" ? "save_receivable" : "save_payable", { p_business: bid, p_id: did as string, p: c.data, p_key: key });
  return error ? fail(`save-${kind}`, error) : done(data, did ? "Changes saved." : kind === "receivable" ? "Receivable added." : "Bill added.");
}
export async function deleteDebt(kind: DebtKind, did: string): Promise<Result<null>> {
  const { error } = await (await db()).rpc(kind === "receivable" ? "delete_receivable" : "delete_payable", { p_id: did });
  return error ? fail(`delete-${kind}`, error) : done(null, "Deleted.");
}
const Payment = z.object({ amount, payment_date: day, account_id: id, payment_method: method, notes: text(2000) });
export async function recordPayment(kind: DebtKind, did: string, input: Input, key: string): Promise<Result<string>> {
  const c = check(Payment, input); if ("bad" in c) return c.bad;
  const p = c.data;
  const { data, error } = await (await db()).rpc(kind === "receivable" ? "record_receivable_payment" : "record_payable_payment", { p_id: did, p_amount: Number(p.amount), p_date: p.payment_date, p_account: p.account_id, p_method: p.payment_method, p_notes: p.notes, p_key: key });
  return error ? fail(`pay-${kind}`, error) : done(data, "Payment recorded.");
}
export async function voidPayment(kind: DebtKind, pid: string): Promise<Result<null>> {
  const { error } = await (await db()).rpc(kind === "receivable" ? "void_receivable_payment" : "void_payable_payment", { p_payment: pid });
  return error ? fail(`void-${kind}`, error) : done(null, "Payment voided and the balance restored.");
}

const Asset = z.object({
  name: z.string().trim().min(1, "Asset name is required.").max(120), category: z.enum(["equipment", "vehicles", "furniture", "electronics", "buildings", "other"]), purchase_date: day, purchase_price: value, current_value: value,
  condition: z.enum(["new", "good", "fair", "poor", "broken"]), description: text(2000), account_id: optId, payment_method: method,
});
export async function saveAsset(bid: string, aid: string | null, input: Input, key: string): Promise<Result<string>> {
  const c = check(Asset, input); if ("bad" in c) return c.bad;
  const { data, error } = await (await db()).rpc("save_asset", { p_business: bid, p_id: aid as string, p: c.data, p_key: key });
  return error ? fail("save-asset", error) : done(data, aid ? "Asset updated." : "Asset added.");
}
export async function deleteAsset(aid: string): Promise<Result<null>> {
  const { error } = await (await db()).rpc("delete_asset", { p_id: aid });
  return error ? fail("delete-asset", error) : done(null, "Asset deleted.");
}

const Contact = z.object({ name: z.string().trim().min(1, "Enter a name.").max(120), phone: text(30), email: z.union([z.literal(""), z.email("Enter a valid email address.")]).default(""), address: text(500), notes: text(2000) });
export async function saveContact(kind: "customers" | "suppliers", bid: string, cid: string | null, input: Input): Promise<Result<null>> {
  const c = check(Contact, input); if ("bad" in c) return c.bad;
  const row = { name: c.data.name, phone: c.data.phone || null, email: c.data.email || null, address: c.data.address || null, notes: c.data.notes || null };
  const table = (await db()).from(kind);
  const { data, error } = cid ? await table.update(row).eq("id", cid).eq("business_id", bid).select("id") : await table.insert({ ...row, business_id: bid }).select("id");
  if (error) return fail(`save-${kind}`, error);
  return data.length ? done(null, cid ? "Contact saved." : "Contact added.") : { ok: false, error: "You do not have permission to do this." };
}
export async function deleteContact(kind: "customers" | "suppliers", cid: string): Promise<Result<null>> {
  const { data, error } = await (await db()).from(kind).update({ deleted_at: new Date().toISOString() }).eq("id", cid).select("id");
  if (error) return fail(`delete-${kind}`, error);
  return data.length ? done(null, "Contact removed. Past records keep the name.") : { ok: false, error: "You do not have permission to do this." };
}

const Category = z.object({ kind: z.enum(["income", "expense"]), name: z.string().trim().min(1, "Enter a name.").max(60), statement_group: z.enum(["revenue", "other_income", "cogs", "operating", "tax"]) })
  .refine((c) => (c.kind === "income") === ["revenue", "other_income"].includes(c.statement_group), { path: ["statement_group"], message: "Choose where it appears in reports." });
export async function saveCategory(bid: string, cid: string | null, input: Input): Promise<Result<string>> {
  const c = check(Category, input); if ("bad" in c) return c.bad;
  const table = (await db()).from("categories");
  const { data, error } = cid ? await table.update({ name: c.data.name, statement_group: c.data.statement_group }).eq("id", cid).eq("business_id", bid).select("id") : await table.insert({ ...c.data, business_id: bid }).select("id");
  if (error) return fail("save-category", error);
  return data.length ? done(data[0].id, cid ? "Category saved." : "Category added.") : { ok: false, error: "You do not have permission to do this." };
}
export async function setCategoriesActive(bid: string, on: string[], off: string[]): Promise<Result<null>> {
  const client = await db();
  for (const [ids, is_active] of [[on, true], [off, false]] as const) {
    if (!ids.length) continue;
    const { error } = await client.from("categories").update({ is_active }).eq("business_id", bid).in("id", ids);
    if (error) return fail("categories", error);
  }
  return done(null, "Categories updated.");
}

