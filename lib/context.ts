import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { db, getUser } from "./supabase/server";
import type { Tables } from "./supabase/database.types";

export type Permission =
  | "income.create" | "tx.read" | "tx.read_own" | "tx.write" | "accounts.read" | "accounts.write" | "categories.write" | "contacts.read" | "contacts.write"
  | "receivables.read" | "receivables.write" | "payables.read" | "payables.write" | "assets.read" | "assets.write" | "reports.read" | "export" | "ai.use"
  | "activity.read" | "members.manage" | "settings.manage" | "billing.manage" | "branches.write";
export type Feature =
  | "receivables" | "full_reports" | "export" | "advanced_charts" | "multi_user" | "ai" | "advanced_analytics" | "branches" | "access_control" | "consolidated" | "priority_support";
export type Role = "owner" | "admin" | "accountant" | "cashier" | "viewer";

type Raw = {
  business: Tables<"businesses">; role: Role; branch_id: string | null; permissions: Permission[]; today: string; writable: boolean;
  plan: { code: string; name: string; features: Partial<Record<Feature, boolean>>; max_transactions: number | null; ai_quota: number };
  usage: { transactions: number };
};

export const requireUser = cache(async () => {
  const user = await getUser();
  if (!user) redirect("/login");
  const { data: profile } = await (await db()).from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (!profile) redirect("/login");
  if (profile.suspended_at) redirect("/suspended");
  return profile;
});

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

export const loadContext = cache(async (bid: string) => {
  if (!isUuid(bid)) return null;
  const { data } = await (await db()).rpc("business_context", { p_business: bid });
  if (!data) return null;
  const raw = data as unknown as Raw;
  return { ...raw, bid, can: (p: Permission) => raw.permissions.includes(p), has: (f: Feature) => Boolean(raw.plan.features[f]) };
});
export type Context = NonNullable<Awaited<ReturnType<typeof loadContext>>>;

/** For pages: signs the user in, resolves the business, and 404s when they have no access to it. */
export async function getContext(bid: string, need?: Permission) {
  await requireUser();
  const ctx = await loadContext(bid);
  if (!ctx) notFound();
  if (!ctx.business.onboarding_completed && ctx.role === "owner") redirect(`/onboarding?business=${bid}`);
  if (need && !ctx.can(need)) redirect(homePath(ctx));
  return ctx;
}

export function homePath(ctx: Context) {
  const b = `/b/${ctx.bid}`;
  if (ctx.can("reports.read")) return `${b}/dashboard`;
  if (ctx.can("tx.read")) return `${b}/transactions`;
  if (ctx.can("tx.read_own")) return `${b}/income`;
  for (const m of ["accounts", "receivables", "payables", "assets"] as const) if (ctx.can(`${m}.read`)) return `${b}/${m}`;
  return `${b}/help`;
}
