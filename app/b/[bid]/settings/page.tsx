import Link from "next/link";
import { redirect } from "next/navigation";
import { History } from "lucide-react";
import { ImageUpload } from "@/components/image-upload";
import { Badge, Card, EmptyState, PageHeader, Pagination, Table, Td, Th, Upgrade, cx } from "@/components/ui";
import { getContext, homePath } from "@/lib/context";
import { publicFile } from "@/lib/env";
import { date, label, money } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import { BranchButton, BusinessForm, CategoryButton, DeleteBusiness, ToggleCategory } from "./forms";
export const metadata = { title: "Business Settings" };

const groups: Record<string, string> = { revenue: "Revenue", other_income: "Other income", cogs: "Cost of goods sold", operating: "Operating expenses", tax: "Tax" };
const nouns: Record<string, string> = { businesses: "business settings", business_members: "team member", invitations: "invitation", financial_accounts: "account", receivable_payments: "customer payment", payable_payments: "bill payment", categories: "category", branches: "branch", payables: "bill" };
const verbs: Record<string, string> = { insert: "Added", update: "Changed", delete: "Deleted" };

export default async function Page({ params, searchParams }: { params: Promise<{ bid: string }>; searchParams: Promise<{ tab?: string; page?: string }> }) {
  const { bid } = await params, q = await searchParams, ctx = await getContext(bid), client = await db(), owner = ctx.can("settings.manage");
  const tabs = [...(owner ? [["profile", "Business"]] : []), ...(ctx.can("categories.write") ? [["categories", "Categories"]] : []), ...(owner ? [["branches", "Branches"]] : []), ...(ctx.can("activity.read") ? [["activity", "Activity log"]] : [])];
  if (!tabs.length) redirect(homePath(ctx));
  const tab = tabs.some(([t]) => t === q.tab) ? q.tab! : tabs[0][0];
  let body;
  if (tab === "profile") {
    const has = async (t: "ledger_entries" | "receivables" | "payables" | "assets") => Boolean((await client.from(t).select("id").eq("business_id", bid).limit(1)).data?.length);
    const locked = (await Promise.all([has("ledger_entries"), has("receivables"), has("payables"), has("assets")])).some(Boolean);
    body = <div className="max-w-3xl space-y-6"><Card title="Logo"><ImageUpload kind="logo" id={bid} src={publicFile(ctx.business.logo_path)} name={ctx.business.name} /><p className="mt-3 text-sm text-muted">Shown on printed reports and PDF files.</p></Card><Card title="Details"><BusinessForm business={ctx.business} currencyLocked={locked} /></Card><Card title="Delete this business"><p className="mb-4 max-w-prose text-sm text-muted">Everyone loses access to {ctx.business.name} and its records. Your other businesses and your subscription are not affected.</p><DeleteBusiness bid={bid} name={ctx.business.name} /></Card></div>;
  } else if (tab === "categories") {
    const { data } = await client.from("categories").select("*").eq("business_id", bid).order("is_active", { ascending: false }).order("name");
    body = <div className="grid items-start gap-6 grid-cols-1 xl:grid-cols-2">{(["income", "expense"] as const).map((k) => <Card key={k} flush title={k === "income" ? "Income categories" : "Expense categories"} action={<CategoryButton bid={bid} kind={k} />}><ul className="divide-y border-t">{(data ?? []).filter((c) => c.kind === k).map((c) => <li key={c.id} className="flex items-center gap-2 px-5 py-2.5 text-sm"><span className={cx("min-w-0 flex-1", !c.is_active && "text-muted")}><span className="font-medium">{c.name}</span> {!c.is_active && <Badge>Hidden</Badge>}<span className="block text-xs text-muted">{groups[c.statement_group]}</span></span><CategoryButton bid={bid} kind={k} category={{ id: c.id, name: c.name, statement_group: c.statement_group }} /><ToggleCategory bid={bid} id={c.id} active={c.is_active} /></li>)}</ul></Card>)}</div>;
  } else if (tab === "branches") {
    if (!ctx.has("branches")) body = <Upgrade bid={bid} owner title="Branches are part of the Enterprise plan">Tag transactions with a branch, compare branches in reports, and limit employees to one branch.</Upgrade>;
    else {
      const { data } = await client.from("branches").select("*").eq("business_id", bid).order("name");
      body = <Card flush title="Branches" action={<BranchButton bid={bid} />} className="max-w-3xl">{data?.length ? <ul className="divide-y border-t">{data.map((b) => <li key={b.id} className="flex items-center gap-3 px-5 py-3 text-sm"><span className="min-w-0 flex-1"><span className="font-medium">{b.name}</span> {!b.is_active && <Badge>Closed</Badge>}<span className="block text-xs text-muted">{b.address}</span></span><BranchButton bid={bid} branch={b} /></li>)}</ul> : <EmptyState icon={History} title="No branches yet">Add your first location to start tagging transactions.</EmptyState>}</Card>;
    }
  } else {
    const page = Math.max(1, Number(q.page) || 1), size = 30;
    const { data } = await client.rpc("list_activity", { p_business: bid, p_limit: size, p_offset: (page - 1) * size });
    body = <Card flush>{data?.length ? <><Table label="Activity log" head={<><Th>When</Th><Th>Who</Th><Th>What</Th><Th className="text-right">Amount</Th></>}>{data.map((a) => <tr key={a.id}><Td className="num whitespace-nowrap text-muted">{date(a.created_at, ctx.business.timezone, true)}</Td><Td className="whitespace-nowrap">{a.actor}</Td><Td>{verbs[a.action] ?? label(a.action)} {nouns[a.entity] ?? a.entity.replace(/s$/, "")}{a.subject && <span className="text-muted">: {a.subject}</span>}</Td><Td className="num text-right whitespace-nowrap">{a.amount && money(Number(a.amount), ctx.business.currency)}</Td></tr>)}</Table><Pagination page={page} size={size} total={Number(data[0].total_count)} href={(n) => `?tab=activity&page=${n}`} /></> : <EmptyState icon={History} title="No activity yet">Changes to records are listed here.</EmptyState>}</Card>;
  }
  return <><PageHeader title="Business Settings" /><nav aria-label="Settings" className="mb-6 flex gap-6 overflow-x-auto border-b">{tabs.map(([t, n]) => <Link key={t} href={`?tab=${t}`} aria-current={t === tab ? "page" : undefined} className={cx("-mb-px min-h-11 border-b-2 py-2.5 text-sm font-medium whitespace-nowrap", t === tab ? "border-brand text-ink" : "border-transparent text-muted hover:text-ink")}>{n}</Link>)}</nav>{body}</>;
}
