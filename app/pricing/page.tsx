import { redirect } from "next/navigation";
import { PlanCards, PlanTable } from "@/components/plans";
import { SiteFooter, SiteHeader } from "@/components/site";
import { LinkButton } from "@/components/ui";
import { supabaseReady } from "@/lib/env";
import { db, getUser } from "@/lib/supabase/server";
export const metadata = { title: "Pricing" };
export default async function Page() {
  if (!supabaseReady) redirect("/setup");
  const [{ data: plans, error }, user] = await Promise.all([(await db()).from("subscription_plans").select("*").eq("is_active", true).order("sort_order"), getUser()]);
  if (error) throw error;
  return <><SiteHeader /><main className="mx-auto max-w-6xl px-4 pt-8 sm:px-6"><h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Pricing</h1><p className="mt-3 max-w-xl text-muted">Start free. Pay for one month at a time by bank transfer, QRIS, e-wallet or card. There is no automatic charge.</p><div className="mt-8"><PlanCards plans={plans} action={(p) => <LinkButton variant={p.price ? "secondary" : "primary"} href={user ? "/billing" : "/register"}>{user ? "Manage my plan" : p.price ? `Start free, then choose ${p.name}` : "Create account"}</LinkButton>} /></div><h2 className="mt-14 mb-4 text-xl font-semibold">Compare plans</h2><PlanTable plans={plans} /></main><SiteFooter /></>;
}
