import Link from "next/link";
import { ReceiptText } from "lucide-react";
import { ShareBars } from "@/components/bars";
import { Trends, type Grain, type Point } from "@/components/charts";
import { RangePicker } from "@/components/filters";
import { TransactionButton } from "@/components/transaction-form";
import { Card, EmptyState, LinkButton, PageHeader, cx } from "@/components/ui";
import { getContext } from "@/lib/context";
import { date, money, percent } from "@/lib/format";
import { formOptions } from "@/lib/options";
import { addDays, daysBetween, monthStart, resolveRange } from "@/lib/range";
import type { Summary } from "@/lib/reports/types";
import { db } from "@/lib/supabase/server";
export const metadata = { title: "Dashboard" };

const pct = (now: number, before: number) => (before ? (now - before) / Math.abs(before) : null);

export default async function Page({ params, searchParams }: { params: Promise<{ bid: string }>; searchParams: Promise<Record<string, string>> }) {
  const ctx = await getContext((await params).bid, "reports.read");
  const range = resolveRange(await searchParams, ctx.today);
  const client = await db(), bid = ctx.bid, basis = ctx.business.accounting_basis, cur = ctx.business.currency;
  const advanced = ctx.has("advanced_charts");
  const windows: Record<Grain, string> = {
    day: daysBetween(range.from, range.to) > 7 && daysBetween(range.from, range.to) <= 62 ? range.from : addDays(range.to, -29),
    week: addDays(range.to, -83), month: monthStart(range.to, -11), year: `${Number(range.to.slice(0, 4)) - 4}-01-01`,
  };
  const grains = Object.keys(windows) as Grain[];
  const [options, summary, cats, recent, profits, cashes] = await Promise.all([
    formOptions(ctx),
    client.rpc("report_summary", { p_business: bid, p_basis: basis, p_from: range.from, p_to: range.to }),
    client.rpc("report_categories", { p_business: bid, p_basis: basis, p_from: range.from, p_to: range.to }),
    ctx.can("tx.read") ? client.from("transactions_view").select("id,description,type,amount,transaction_date,category_name,account_name,to_account_name").eq("business_id", bid).order("transaction_date", { ascending: false }).order("created_at", { ascending: false }).limit(7) : { data: null },
    Promise.all(grains.map((g) => client.rpc("report_profit_series", { p_business: bid, p_basis: basis, p_from: windows[g], p_to: range.to, p_grain: g }))),
    advanced ? Promise.all(grains.map((g) => client.rpc("report_cash_series", { p_business: bid, p_from: windows[g], p_to: range.to, p_grain: g }))) : null,
  ]);
  if (summary.error) throw new Error(summary.error.message);
  const s = summary.data as unknown as Summary;
  const net = s.income - s.expense, prevNet = s.prev_income - s.prev_expense;
  const series = (list: { data: unknown }[]) => Object.fromEntries(grains.map((g, i) => [g, (list[i].data ?? []) as Point[]])) as Record<Grain, Point[]>;
  const against = `${date(s.prev_from)}${s.prev_to === s.prev_from ? "" : ` – ${date(s.prev_to)}`}`;
  const compare = (now: number, before: number, upIsGood = true) => {
    const d = pct(now, before);
    if (d === null) return <span className="text-muted">Nothing to compare with yet</span>;
    if (Math.abs(d) < 0.0005) return <span className="text-muted">Same as {against}</span>;
    return <span title={`Compared with ${against}`}><span className={cx("font-medium", d > 0 === upIsGood ? "text-good-ink" : "text-bad-ink")}>{d > 0 ? "▲" : "▼"} {percent(Math.abs(d))}</span> <span className="text-muted">vs {against}</span></span>;
  };
  const card = (name: string, value: number, foot: React.ReactNode, href: string | null, strong?: boolean) => (
    <div className="card relative p-5"><p className="text-sm text-muted">{href ? <Link href={href} className="after:absolute after:inset-0 after:rounded-xl hover:text-ink">{name}</Link> : name}</p>
      <p className={cx("num mt-1.5 truncate text-2xl font-semibold tracking-tight", strong && value < 0 && "text-bad-ink")} title={money(value, cur)}>{money(value, cur)}</p><p className="mt-2 text-xs">{foot}</p></div>
  );
  const rq = `range=${range.preset}${range.preset === "custom" ? `&from=${range.from}&to=${range.to}` : ""}`;

  const runway = s.avg_monthly_expense_3m > 0 ? s.cash_balance / s.avg_monthly_expense_3m : null;
  const cover = s.payables > 0 ? (s.cash_balance + s.receivables) / s.payables : null;
  const health: { name: string; value: string; note: string; state: "good" | "watch" | "none" }[] = [
    { name: "Net profit margin", value: s.income > 0 ? percent(net / s.income) : "-", note: "Net profit ÷ income in this period", state: s.income > 0 ? (net > 0 ? "good" : "watch") : "none" },
    { name: "Expense ratio", value: s.income > 0 ? percent(s.expense / s.income) : "-", note: "Expenses ÷ income in this period", state: s.income > 0 ? (s.expense / s.income < 0.9 ? "good" : "watch") : "none" },
    { name: "Cash runway", value: runway === null ? "-" : `${runway.toLocaleString("id-ID", { maximumFractionDigits: 1 })} months`, note: "Cash ÷ average monthly spending, last 3 full months", state: runway === null ? "none" : runway >= 2 ? "good" : "watch" },
    { name: "Overdue receivables", value: s.receivables > 0 ? percent(s.receivables_overdue / s.receivables) : "-", note: "Share of customer debt past its due date", state: s.receivables > 0 ? (s.receivables_overdue / s.receivables <= 0.2 ? "good" : "watch") : "none" },
    { name: "Bill coverage", value: cover === null ? "-" : `${cover.toLocaleString("id-ID", { maximumFractionDigits: 1 })}×`, note: "Cash and receivables ÷ unpaid bills", state: cover === null ? "none" : cover >= 1.5 ? "good" : "watch" },
  ];
  const expenses = (cats.data ?? []).filter((c) => c.kind === "expense");
  const target = ctx.business.monthly_profit_target;

  return (
    <>
      <PageHeader title="Dashboard" description={`${date(range.from)}${range.from === range.to ? "" : ` – ${date(range.to)}`} · ${basis === "cash" ? "Cash basis" : "Accrual basis"}`}>
        <RangePicker value={range.preset} from={range.from} to={range.to} />
        {ctx.can("tx.write") && <TransactionButton kind="expense" options={options} variant="secondary" />}
        {ctx.can("income.create") && <TransactionButton kind="income" options={options} />}
      </PageHeader>
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        {card("Total income", s.income, compare(s.income, s.prev_income), ctx.can("tx.read") ? `/b/${bid}/income?${rq}` : null)}
        {card("Total expenses", s.expense, compare(s.expense, s.prev_expense, false), ctx.can("tx.read") ? `/b/${bid}/expenses?${rq}` : null)}
        {card("Net profit", net, target && range.preset === "month" ? <span className="text-muted">{percent(Math.max(0, net / target), 0)} of the {money(target, cur)} monthly target</span> : compare(net, prevNet), null, true)}
        {card("Cash balance", s.cash_balance, <span className="text-muted">Across all accounts, now</span>, ctx.can("accounts.read") ? `/b/${bid}/accounts` : null, true)}
        {card("Total receivables", s.receivables, s.receivables_overdue > 0 ? <span className="font-medium text-bad-ink">{money(s.receivables_overdue, cur)} overdue</span> : <span className="text-muted">Nothing overdue</span>, ctx.can("receivables.read") ? `/b/${bid}/receivables` : null)}
        {card("Total payables", s.payables, s.payables_overdue > 0 ? <span className="font-medium text-bad-ink">{money(s.payables_overdue, cur)} overdue</span> : <span className="text-muted">Nothing overdue</span>, ctx.can("payables.read") ? `/b/${bid}/payables` : null)}
      </div>
      <div className="mt-6"><Trends key={range.preset} initial={range.preset === "year" ? "month" : "day"} profit={series(profits)} cash={cashes ? series(cashes) : null} currency={cur} basis={basis === "cash" ? "Cash basis" : "Accrual basis"} /></div>
      <div className="mt-6 grid gap-6 grid-cols-1 lg:grid-cols-5">
        <Card className={recent.data ? "lg:col-span-2" : "lg:col-span-5"} title="Expense categories"><ShareBars rows={expenses} currency={cur} /></Card>
        {recent.data && <Card className="lg:col-span-3" flush title="Recent transactions" action={<LinkButton variant="ghost" size="sm" href={`/b/${bid}/transactions`}>View all</LinkButton>}>
          {recent.data.length ? <ul className="divide-y border-t">{recent.data.map((t) => (
            <li key={t.id} className="relative flex items-center justify-between gap-4 px-5 py-3 text-sm hover:bg-slate-50"><div className="min-w-0"><Link href={`/b/${bid}/transactions?view=${t.id}`} className="block truncate font-medium after:absolute after:inset-0">{t.description}</Link><span className="block truncate text-xs text-muted">{date(t.transaction_date)} · {t.type === "transfer" ? `${t.account_name ?? ""} → ${t.to_account_name ?? ""}` : t.category_name ?? "Asset purchase"}</span></div>
              <span className={cx("num shrink-0 font-medium", t.type === "income" && "text-good-ink")}>{t.type === "income" ? "+" : t.type === "transfer" ? "" : "−"}{money(t.amount!, cur)}</span></li>
          ))}</ul> : <EmptyState icon={ReceiptText} title="No transactions yet">Record your first income or expense to bring this page to life.</EmptyState>}
        </Card>}
      </div>
      {advanced ? (
        <Card className="mt-6" title="Financial health"><dl className="grid gap-x-8 gap-y-5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">{health.map((h) => <div key={h.name}><dt className="text-sm text-muted">{h.name}</dt><dd className="mt-1 text-lg font-semibold">{h.value} {h.state !== "none" && <span className={cx("text-xs font-medium", h.state === "good" ? "text-good-ink" : "text-amber-700")}>{h.state === "good" ? "Healthy" : "Watch"}</span>}</dd><dd className="mt-1 text-xs text-muted">{h.note}</dd></div>)}</dl></Card>
      ) : ctx.role === "owner" && <p className="mt-6 text-sm text-muted">Cash flow, profit trend and financial health indicators are part of the full version. <Link className="font-medium text-brand hover:underline" href={`/b/${bid}/subscription`}>See the full version</Link></p>}
    </>
  );
}
