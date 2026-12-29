import "server-only";
import { cache } from "react";
import type { Context } from "./context";
import { db } from "./supabase/server";

/** Choices for the entry forms. Cashiers get account names without balances. */
export const formOptions = cache(async (ctx: Context) => {
  const client = await db();
  const [accounts, categories, branches, customers, suppliers] = await Promise.all([
    ctx.can("income.create") ? client.rpc("account_options", { p_business: ctx.bid }) : { data: [] },
    client.from("categories").select("id,name,kind,is_active").eq("business_id", ctx.bid).order("name"),
    ctx.has("branches") ? client.from("branches").select("id,name").eq("business_id", ctx.bid).eq("is_active", true).order("name") : { data: [] },
    ctx.can("contacts.read") ? client.from("customers").select("name").eq("business_id", ctx.bid).is("deleted_at", null).order("name").limit(500) : { data: [] },
    ctx.can("contacts.read") ? client.from("suppliers").select("name").eq("business_id", ctx.bid).is("deleted_at", null).order("name").limit(500) : { data: [] },
  ]);
  return {
    accounts: accounts.data ?? [], categories: categories.data ?? [], branches: ctx.branch_id ? [] : branches.data ?? [],
    customers: (customers.data ?? []).map((c) => c.name), suppliers: (suppliers.data ?? []).map((c) => c.name),
    today: ctx.today, currency: ctx.business.currency, bid: ctx.bid,
  };
});
export type FormOptions = Awaited<ReturnType<typeof formOptions>>;
