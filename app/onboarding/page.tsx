import { redirect } from "next/navigation";
import { Logo } from "@/components/ui";
import { loadContext, requireUser } from "@/lib/context";
import { db } from "@/lib/supabase/server";
import { Wizard } from "./wizard";
export const metadata = { title: "Set up your business" };

export default async function Page({ searchParams }: { searchParams: Promise<{ business?: string; new?: string; step?: string }> }) {
  await requireUser();
  const q = await searchParams;
  const client = await db();
  const { data: list } = await client.rpc("my_workspaces");
  // Resume an unfinished setup rather than starting a second business.
  const bid = q.business ?? (q.new ? undefined : list?.find((b) => b.role === "owner" && !b.onboarding_completed)?.id);
  const ctx = bid ? await loadContext(bid) : null;
  if (ctx && (ctx.business.onboarding_completed || ctx.role !== "owner")) redirect(`/b/${ctx.bid}`);
  const [accounts, categories] = ctx ? await Promise.all([
    client.from("financial_accounts").select("id,name,type,institution,opening_balance").eq("business_id", ctx.bid).is("archived_at", null).order("created_at"),
    client.from("categories").select("id,name,kind,is_active").eq("business_id", ctx.bid).order("created_at").order("name"),
  ]) : [null, null];
  const step = ctx ? Math.min(Math.max(Number(q.step) || 2, 2), accounts?.data?.length ? 5 : 2) : 1;
  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
      <div className="flex items-center justify-between"><Logo />{(list?.length ?? 0) > 0 && !ctx && <a href="/home" className="text-sm font-medium text-brand hover:underline">Cancel</a>}</div>
      <Wizard key={step} step={step} bid={ctx?.bid ?? null} currency={ctx?.business.currency ?? "IDR"} today={ctx?.today ?? ""} accounts={accounts?.data ?? []} categories={categories?.data ?? []} hasDemo={Boolean(list?.some((b) => b.is_demo))} />
    </main>
  );
}
