import Link from "next/link";
import { Package } from "lucide-react";
import { deleteAsset } from "@/actions/books";
import { AssetButton, type AssetRow } from "@/components/asset-form";
import { ShareBars } from "@/components/bars";
import { ViewDrawer } from "@/components/client";
import { DrawerAction } from "@/components/drawer-action";
import { ClearFilters, FilterSelect, SearchBox } from "@/components/filters";
import { Card, Detail, EmptyState, PageHeader, Table, Td, Th } from "@/components/ui";
import { getContext, type Context } from "@/lib/context";
import { date, label, money } from "@/lib/format";
import { formOptions } from "@/lib/options";
import { allRows } from "@/lib/reports/build";
import { db } from "@/lib/supabase/server";
export const metadata = { title: "Assets" };
const catName = (c: string) => (c === "other" ? "Other assets" : label(c));

export default async function Page({ params, searchParams }: { params: Promise<{ bid: string }>; searchParams: Promise<Record<string, string>> }) {
  const ctx = await getContext((await params).bid, "assets.read"), q = await searchParams, cur = ctx.business.currency, base = `/b/${ctx.bid}/assets`;
  const client = await db();
  const [all, options] = await Promise.all([allRows((a, b) => client.from("assets").select("*").eq("business_id", ctx.bid).order("purchase_date", { ascending: false }).order("id").range(a, b)), formOptions(ctx)]);
  const write = ctx.can("assets.write");
  const rows = all.filter((a) => (!q.category || a.category === q.category) && (!q.q || a.name.toLowerCase().includes(q.q.toLowerCase())));
  const total = all.reduce((s, a) => s + a.current_value, 0), cost = all.reduce((s, a) => s + a.purchase_price, 0);
  const by = Object.entries(Object.groupBy(all, (a) => a.category)).map(([k, v]) => ({ name: catName(k), amount: v!.reduce((s, a) => s + a.current_value, 0) })).sort((a, b) => b.amount - a.amount);
  const keep = new URLSearchParams(Object.entries(q).filter(([k]) => k !== "view"));
  return (
    <>
      <PageHeader title="Assets" description="What your business owns. Kept apart from day-to-day expenses.">{write && <AssetButton options={options} />}</PageHeader>
      {all.length > 0 && <div className="mb-6 grid gap-4 grid-cols-1 lg:grid-cols-3"><div className="card p-5"><p className="text-sm text-muted">Total asset value</p><p className="num mt-1 text-2xl font-semibold">{money(total, cur)}</p><p className="mt-2 text-xs text-muted">Bought for {money(cost, cur)}. Values are your own estimates; depreciation is not calculated.</p></div><div className="card p-5 lg:col-span-2"><ShareBars rows={by} currency={cur} /></div></div>}
      <Card flush>
        {all.length > 0 && <div className="flex flex-wrap gap-2 border-b p-4"><SearchBox placeholder="Search assets" /><FilterSelect name="category" label="Category" all="All categories" options={["equipment", "vehicles", "furniture", "electronics", "buildings", "other"].map((c) => ({ value: c, label: catName(c) }))} /><ClearFilters keys={["q", "category"]} /></div>}
        {rows.length ? <Table label="Assets" head={<><Th>Asset</Th><Th className="hidden md:table-cell">Category</Th><Th className="hidden sm:table-cell">Purchased</Th><Th className="hidden lg:table-cell">Condition</Th><Th className="hidden text-right md:table-cell">Purchase price</Th><Th className="text-right">Current value</Th></>}>
          {rows.map((a) => <tr key={a.id} className="relative hover:bg-slate-50"><Td><Link scroll={false} href={`${base}?${keep.size ? `${keep}&` : ""}view=${a.id}`} className="font-medium after:absolute after:inset-0">{a.name}</Link></Td><Td className="hidden md:table-cell">{catName(a.category)}</Td><Td className="num hidden whitespace-nowrap text-muted sm:table-cell">{date(a.purchase_date)}</Td><Td className="hidden lg:table-cell">{label(a.condition)}</Td><Td className="num hidden text-right whitespace-nowrap text-muted md:table-cell">{money(a.purchase_price, cur)}</Td><Td className="num text-right font-medium whitespace-nowrap">{money(a.current_value, cur)}</Td></tr>)}
        </Table> : <EmptyState icon={Package} title={all.length ? "Nothing matches these filters" : "No assets yet"} action={!all.length && write && <AssetButton options={options} />}>{all.length ? "Clear the filters to see everything." : "Add equipment, vehicles, furniture and other things of lasting value."}</EmptyState>}
      </Card>
      {q.view && <Drawer ctx={ctx} asset={all.find((a) => a.id === q.view)} write={write} />}
    </>
  );
}

async function Drawer({ ctx, asset: a, write }: { ctx: Context; asset?: AssetRow & { attachment_name: string | null }; write: boolean }) {
  if (!a) return <ViewDrawer title="Not found"><p className="text-sm text-muted">This asset was deleted.</p></ViewDrawer>;
  const cur = ctx.business.currency;
  const [{ data: history }, options] = await Promise.all([(await db()).from("asset_history").select("*").eq("asset_id", a.id).order("created_at", { ascending: false }), formOptions(ctx)]);
  return (
    <ViewDrawer title={a.name}>
      <p className="text-sm text-muted">Current estimated value</p><p className="num text-2xl font-semibold">{money(a.current_value, cur)}</p>
      {write && <div className="mt-4 flex gap-2"><AssetButton options={options} asset={a} /><DrawerAction label="Delete" title={`Delete ${a.name}?`} body={a.transaction_id ? "Its purchase is removed too, and the money returns to the account it was paid from." : "It was not paid from an account, so your cash balance does not change."} confirm="Delete" action={deleteAsset.bind(null, a.id)} /></div>}
      <div className="mt-4"><Detail rows={[["Category", catName(a.category)], ["Condition", label(a.condition)], ["Purchase date", date(a.purchase_date)], ["Purchase price", money(a.purchase_price, cur)], ["Description", a.description], ["Attachment", a.attachment_name && <a className="font-medium text-brand hover:underline" target="_blank" rel="noreferrer" href={`/api/files?kind=asset&id=${a.id}`}>{a.attachment_name}</a>]]} /></div>
      <h3 className="mt-6 mb-2 text-sm font-semibold">History</h3>
      <ul className="divide-y rounded-lg border">{history?.map((h) => <li key={h.id} className="flex justify-between gap-3 px-3 py-2.5 text-sm"><span>{h.event}<span className="block text-xs text-muted">{date(h.created_at, ctx.business.timezone)} · {label(h.condition)}</span></span><span className="num font-medium">{money(h.value, cur)}</span></li>)}</ul>
    </ViewDrawer>
  );
}
