import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { FilterSelect, RangePicker } from "@/components/filters";
import { BasisPicker, MonthPicker, PrintButton, YearPicker } from "@/components/report-controls";
import { ReportView } from "@/components/report-view";
import { Card, LinkButton, Notice, PageHeader, Table, Td, Th, Upgrade } from "@/components/ui";
import { getContext, type Context } from "@/lib/context";
import { publicFile } from "@/lib/env";
import { date, money } from "@/lib/format";
import { resolveRange } from "@/lib/range";
import { TooManyRows, basisLabel, buildReport, needs, periodText, reportRange, reportTypes, usesBasis, type ReportType } from "@/lib/reports/build";
import type { Basis } from "@/lib/reports/types";
import { db } from "@/lib/supabase/server";

type Props = { params: Promise<{ bid: string; type: string }>; searchParams: Promise<Record<string, string>> };
export async function generateMetadata({ params }: Props) { const { type } = await params; return { title: type in reportTypes ? reportTypes[type as ReportType].name : "Consolidated report" }; }

export default async function Page({ params, searchParams }: Props) {
  const { bid, type: t } = await params, q = await searchParams;
  const ctx = await getContext(bid, "reports.read");
  const basis: Basis = q.basis === "cash" || q.basis === "accrual" ? q.basis : ctx.business.accounting_basis;
  const back = <Link href={`/b/${bid}/reports`} className="no-print mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="size-4" aria-hidden />Financial reports</Link>;
  if (t === "consolidated" && ctx.role === "owner") return <>{back}<Consolidated ctx={ctx} q={q} basis={basis} /></>;
  if (!(t in reportTypes)) notFound();
  const type = t as ReportType, need = needs(type), info = reportTypes[type];
  if (need && !ctx.has(need)) return <>{back}<PageHeader title={info.name} /><Upgrade bid={bid} owner={ctx.role === "owner"} title={`This report is part of the ${need === "full_reports" ? "Pro" : "Business"} plan`}>{info.about}</Upgrade></>;
  const client = await db(), range = reportRange(type, q, ctx.today, resolveRange);
  const branches = ctx.has("branches") && !["cash-flow", "receivables", "payables", "assets", "analytics"].includes(type) ? (await client.from("branches").select("id,name").eq("business_id", bid).order("name")).data ?? [] : [];
  const branch = branches.find((b) => b.id === q.branch);
  const report = await buildReport(client, ctx, type, { range, basis, branch: branch?.id }).catch((e) => { if (e instanceof TooManyRows) return e.message; throw e; });
  if (typeof report === "string") return <>{back}<PageHeader title={info.name}><RangePicker value={range.preset} from={range.from} to={range.to} /></PageHeader><Notice tone="warn">{report}</Notice></>;
  if (branch) report.notes.unshift(`Branch: ${branch.name}.`);
  const query = new URLSearchParams({ business: bid, report: type, basis, ...(branch ? { branch: branch.id } : {}), ...(type === "monthly" ? { month: range.from.slice(0, 7) } : type === "annual" ? { year: range.from.slice(0, 4) } : { range: "custom", from: range.from, to: range.to }) });
  return (
    <>
      <div className="no-print">{back}<PageHeader title={info.name} description={info.about}>
        {type === "monthly" ? <MonthPicker value={range.from.slice(0, 7)} /> : type === "annual" ? <YearPicker value={range.from.slice(0, 4)} /> : type !== "assets" && <RangePicker value={range.preset} from={range.from} to={range.to} />}
        {usesBasis(type) && <BasisPicker value={basis} />}
        {branches.length > 0 && <FilterSelect name="branch" label="Branch" all="All branches" options={branches.map((b) => ({ value: b.id, label: b.name }))} />}
        <PrintButton />
        {ctx.can("export") && <><LinkButton prefetch={false} variant="secondary" href={`/api/export?${query}&format=pdf`}><Download className="size-4" aria-hidden />PDF</LinkButton><LinkButton prefetch={false} variant="secondary" href={`/api/export?${query}&format=xlsx`}><Download className="size-4" aria-hidden />Excel</LinkButton></>}
      </PageHeader>{!ctx.has("export") && ctx.role === "owner" && <p className="-mt-3 mb-5 text-sm text-muted">PDF and Excel downloads are part of the Pro plan. <Link className="font-medium text-brand hover:underline" href={`/b/${bid}/subscription`}>Compare plans</Link></p>}</div>
      <ReportView report={report} business={ctx.business} currency={ctx.business.currency} logo={publicFile(ctx.business.logo_path)} printed={date(new Date(), ctx.business.timezone, true)} />
    </>
  );
}

async function Consolidated({ ctx, q, basis }: { ctx: Context; q: Record<string, string>; basis: Basis }) {
  const range = resolveRange(q, ctx.today);
  if (!ctx.has("consolidated")) return <><PageHeader title="Consolidated report" /><Upgrade bid={ctx.bid} owner title="Consolidated reports are part of the Enterprise plan">See the results of every business you own in one table.</Upgrade></>;
  const { data, error } = await (await db()).rpc("report_consolidated", { p_basis: basis, p_from: range.from, p_to: range.to });
  if (error) throw new Error(error.message);
  const keys = ["income", "expense", "net", "cash", "receivables", "payables"] as const;
  const rows = data.map((r) => ({ ...r, net: r.income - r.expense }));
  return (
    <>
      <PageHeader title="Consolidated report" description={`${periodText(range)} · ${basisLabel(basis)}`}><RangePicker value={range.preset} from={range.from} to={range.to} /><BasisPicker value={basis} /><PrintButton /></PageHeader>
      <div className="space-y-6">{[...new Set(rows.map((r) => r.currency))].map((cur) => { const list = rows.filter((r) => r.currency === cur); return (
        <Card key={cur} flush title={`Businesses in ${cur}`}><Table label={`Businesses in ${cur}`} head={<><Th>Business</Th>{["Income", "Expenses", "Net profit", "Cash now", "Receivables now", "Payables now"].map((h) => <Th key={h} className="text-right">{h}</Th>)}</>}>
          {list.map((r) => <tr key={r.business_id}><Td className="font-medium"><Link className="hover:underline" href={`/b/${r.business_id}`}>{r.name}</Link></Td>{keys.map((k) => <Td key={k} className="num text-right whitespace-nowrap">{money(r[k], cur)}</Td>)}</tr>)}
          <tr className="bg-slate-50 font-semibold"><Td>Total</Td>{keys.map((k) => <Td key={k} className="num text-right whitespace-nowrap">{money(list.reduce((s, r) => s + r[k], 0), cur)}</Td>)}</tr>
        </Table></Card>); })}</div>
      <p className="mt-4 text-sm text-muted">Currencies are never converted or added together. Payments between your own businesses are not eliminated.</p>
    </>
  );
}
