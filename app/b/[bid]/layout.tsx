import { Shell } from "@/components/shell";
import { LinkButton } from "@/components/ui";
import { getContext, requireUser } from "@/lib/context";
import { publicFile } from "@/lib/env";
import { db } from "@/lib/supabase/server";

export default async function BusinessLayout({ children, params }: { children: React.ReactNode; params: Promise<{ bid: string }> }) {
  const { bid } = await params;
  const profile = await requireUser();
  const ctx = await getContext(bid);
  const client = await db();
  await client.rpc("refresh_notifications", { p_business: bid });
  const [{ data: workspaces }, { data: notes }, { count }, { data: admin }] = await Promise.all([
    client.rpc("my_workspaces"),
    client.from("notifications").select("id,title,body,link,read_at,created_at").order("created_at", { ascending: false }).limit(12),
    client.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
    client.from("platform_admins").select("user_id").maybeSingle(),
  ]);
  const max = ctx.plan.max_transactions, used = ctx.usage.transactions;
  const strip = "no-print flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b px-4 py-2.5 text-sm sm:px-6 lg:px-8";
  const banner = (
    <>
      {ctx.business.is_demo && <div className={`${strip} bg-amber-50 text-amber-900`}><span><strong className="font-semibold">Demo workspace.</strong> Everything here is sample data, separate from your real books.</span><LinkButton size="sm" variant="secondary" href="/onboarding?new=1">Set up my business</LinkButton></div>}
      {!ctx.writable && <div className={`${strip} bg-amber-50 text-amber-900`}><span>This business is read-only because a free account includes fewer businesses.</span>{ctx.role === "owner" && <LinkButton size="sm" variant="secondary" href={`/b/${bid}/subscription`}>See the full version</LinkButton>}</div>}
      {max !== null && used >= max * 0.8 && <div className={`${strip} bg-amber-50 text-amber-900`}><span>{used} of {max} free transactions used this month{used >= max && ". New entries are paused until next month or until you buy the full version"}.</span>{ctx.role === "owner" && <LinkButton size="sm" variant="secondary" href={`/b/${bid}/subscription`}>See the full version</LinkButton>}</div>}
    </>
  );
  return (
    <Shell bid={bid} business={{ name: ctx.business.name, is_demo: ctx.business.is_demo }} role={ctx.role} permissions={ctx.permissions} workspaces={workspaces ?? []} notes={notes ?? []} unread={count ?? 0}
      user={{ name: profile.full_name || profile.email, avatar: publicFile(profile.avatar_path) }} isAdmin={Boolean(admin)} banner={banner}>{children}</Shell>
  );
}
