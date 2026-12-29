import Link from "next/link";
import { ChevronRight, Lock } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { getContext } from "@/lib/context";
import { needs, reportTypes, type ReportType } from "@/lib/reports/build";
export const metadata = { title: "Financial reports" };

const groups: [string, (ReportType | "consolidated")[]][] = [["Profit", ["income-statement", "profit-loss", "income", "expenses"]], ["Cash and debts", ["cash-flow", "receivables", "payables", "assets"]], ["Summaries and analysis", ["monthly", "annual", "analytics", "consolidated"]]];
export default async function Page({ params }: { params: Promise<{ bid: string }> }) {
  const ctx = await getContext((await params).bid, "reports.read");
  return (
    <>
      <PageHeader title="Financial reports" description="Calculated from your recorded transactions each time you open them." />
      <div className="space-y-8">{groups.map(([title, list]) => (
        <section key={title}><h2 className="mb-3 text-sm font-semibold">{title}</h2><ul className="card divide-y">{list.filter((t) => t !== "consolidated" || ctx.role === "owner").map((t) => {
          const r = t === "consolidated" ? { name: "Consolidated report", about: "All the businesses you own, side by side." } : reportTypes[t], f = t === "consolidated" ? "consolidated" : needs(t), locked = f && !ctx.has(f);
          return <li key={t} className="relative flex items-center gap-4 px-5 py-4 hover:bg-slate-50"><div className="min-w-0 flex-1"><Link className="font-medium after:absolute after:inset-0" href={`/b/${ctx.bid}/reports/${t}`}>{r.name}</Link><p className="text-sm text-muted">{r.about}</p></div>{locked ? <span className="flex items-center gap-1.5 text-xs text-muted"><Lock className="size-3.5" aria-hidden />{f === "consolidated" ? "Enterprise" : f === "advanced_analytics" ? "Business" : "Pro"}</span> : <ChevronRight className="size-4 text-slate-400" aria-hidden />}</li>;
        })}</ul></section>
      ))}</div>
    </>
  );
}
