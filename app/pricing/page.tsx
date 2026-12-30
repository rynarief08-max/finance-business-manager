import { redirect } from "next/navigation";
import { FullVersion } from "@/components/plans";
import { SiteFooter, SiteHeader } from "@/components/site";
import { LinkButton } from "@/components/ui";
import { supabaseReady } from "@/lib/env";
import { freeLimits } from "@/lib/plans";
import { db, getUser } from "@/lib/supabase/server";
export const metadata = { title: "Pricing" };
export default async function Page() {
  if (!supabaseReady) redirect("/setup");
  const [{ data: plans, error }, user] = await Promise.all([(await db()).from("subscription_plans").select("*").in("code", ["free", "full"]), getUser()]);
  if (error) throw error;
  const full = plans.find((p) => p.code === "full")!, free = plans.find((p) => p.code === "free")!;
  return <><SiteHeader /><main className="mx-auto max-w-6xl px-4 pt-8 sm:px-6"><h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Pay once, use everything</h1><p className="mt-3 max-w-xl text-muted">One product with every feature. Pay a single time by bank transfer, QRIS, e-wallet or card. There is no subscription and no automatic charge.</p>
    <div className="mt-8"><FullVersion plan={full} action={<LinkButton className="w-full" href={user ? "/billing" : "/register"}>{!user ? "Create free account" : full.is_active ? "Buy the full version" : "Open my account"}</LinkButton>} /></div>
    <h2 className="mt-12 text-xl font-semibold">Try it before you buy</h2><p className="mt-2 max-w-xl text-muted">{freeLimits(free)} You can also open a demo workspace with sample data.</p></main><SiteFooter /></>;
}
