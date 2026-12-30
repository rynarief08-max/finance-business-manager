import type { SupabaseClient } from "@supabase/supabase-js";
import type { Context, Feature } from "../context";
import { date, label, monthName } from "../format";
import { addDays, type Range } from "../range";
import type { Database } from "../supabase/database.types";
import type { Basis, CashFlow, Summary } from "./types";

/** One neutral description of a report, drawn by the web page, the PDF and the Excel file alike. */
export type Cell = string | number | null;
export type Row = { cells: Cell[]; kind?: "total" | "sub" | "head"; };
export type Column = { name: string; type: "text" | "money" | "percent" | "number" };
export type Section = { title?: string; columns: Column[]; rows: Row[]; empty?: string };
export type Report = { title: string; basis: string; period: string; notes: string[]; sections: Section[]; chart?: { series: { key: string; name: string; color: string }[]; data: { bucket: string; [k: string]: string | number }[]; grain: "day" | "week" | "month" } };

export const reportTypes = {
  "income-statement": { name: "Income statement", about: "Revenue, cost of goods, operating costs, taxes and net profit, step by step.", basis: true },
  "profit-loss": { name: "Profit and loss", about: "Income and expenses by category, with each one's share and change.", basis: true },
  "cash-flow": { name: "Cash flow statement", about: "How your cash moved from the opening to the closing balance.", feature: "full_reports" },
  income: { name: "Income report", about: "Income by category and every entry behind it.", },
  expenses: { name: "Expense report", about: "Spending by category and every entry behind it.", },
  receivables: { name: "Accounts receivable report", about: "What customers owe, by age.", feature: "full_reports" },
  payables: { name: "Accounts payable report", about: "What you owe suppliers, by age.", feature: "full_reports" },
  assets: { name: "Asset report", about: "Everything your business owns and its current value.", feature: "full_reports" },
  monthly: { name: "Monthly financial summary", about: "One month compared with the month before.", basis: true, feature: "full_reports" },
  annual: { name: "Annual financial summary", about: "Twelve months side by side, with yearly totals.", basis: true, feature: "full_reports" },
  analytics: { name: "Advanced analytics", about: "Category changes, top customers and top suppliers.", basis: true, feature: "advanced_analytics" },
} as const satisfies Record<string, { name: string; about: string; basis?: true; feature?: Feature }>;
export type ReportType = keyof typeof reportTypes;
export const needs = (t: ReportType): Feature | undefined => (reportTypes[t] as { feature?: Feature }).feature;
export const usesBasis = (t: ReportType) => "basis" in reportTypes[t];

type Client = SupabaseClient<Database>;
export type Params = { range: Range; basis: Basis; branch?: string | null };
type Cat = Database["public"]["Functions"]["report_categories"]["Returns"][number];

const must = <T>(r: { data: T | null; error: { message: string; code?: string } | null }): T => { if (r.error) throw Object.assign(new Error(r.error.message), { code: r.error.code }); return r.data as T; };
const M = (name: string): Column => ({ name, type: "money" }), T = (name: string): Column => ({ name, type: "text" }), P = (name: string): Column => ({ name, type: "percent" });
const total = (rows: { amount: number }[]) => rows.reduce((s, r) => s + r.amount, 0);
const change = (now: number, before: number) => (before ? (now - before) / Math.abs(before) : null);
export const basisLabel = (b: Basis) => (b === "cash" ? "Cash basis" : "Accrual basis");
const basisNote = (b: Basis) => (b === "cash" ? "Cash basis: income and expenses count when money is received or paid." : "Accrual basis: income and expenses count when an invoice or bill is issued, paid or not.");
const exclusions = "Transfers, opening balances and asset purchases are not income or expenses. Depreciation is not calculated.";
export const periodText = (r: { from: string; to: string }) => (r.from === r.to ? date(r.from) : `${date(r.from)} – ${date(r.to)}`);

export class TooManyRows extends Error { message = "This period has too many entries for one report. Choose a shorter period."; }
/** Reads every page, because PostgREST caps a single response at 1,000 rows. Stops with an error rather than return a partial list whose totals would be wrong. */
export async function allRows<R>(page: (from: number, to: number) => PromiseLike<{ data: R[] | null; error: { message: string } | null }>, cap = 50000) {
  const out: R[] = [];
  for (let i = 0; i < cap; i += 1000) { const rows = must(await page(i, i + 999)); out.push(...rows); if (rows.length < 1000) return out; }
  throw new TooManyRows();
}

export async function buildReport(client: Client, ctx: Context, type: ReportType, { range, basis, branch }: Params): Promise<Report> {
  const p_business = ctx.bid, p_branch = branch ?? undefined;
  const cats = async (from: string, to: string, b: Basis = basis) => must(await client.rpc("report_categories", { p_business, p_basis: b, p_from: from, p_to: to, p_branch }));
  const summary = async (from: string, to: string) => must(await client.rpc("report_summary", { p_business, p_basis: basis, p_from: from, p_to: to, p_branch })) as unknown as Summary;
  const days = (Date.parse(range.to) - Date.parse(range.from)) / 86400000, grain = days <= 45 ? "day" : days <= 180 ? "week" : "month";
  const profitChart = async (): Promise<Report["chart"]> => ({ grain, series: [{ key: "income", name: "Income", color: "#2563EB" }, { key: "expense", name: "Expenses", color: "#EF4444" }], data: must(await client.rpc("report_profit_series", { p_business, p_basis: basis, p_from: range.from, p_to: range.to, p_grain: grain, p_branch })) });
  const report = (r: Partial<Report> & Pick<Report, "sections">): Report => ({ title: reportTypes[type].name, basis: usesBasis(type) ? basisLabel(basis) : "", period: periodText(range), notes: [], ...r });

  switch (type) {
    case "income-statement": {
      const [list, chart] = await Promise.all([cats(range.from, range.to), profitChart()]);
      const of = (g: string) => list.filter((c) => c.statement_group === g);
      const revenue = total(of("revenue")), cogs = total(of("cogs")), operating = total(of("operating")), other = total(of("other_income")), tax = total(of("tax"));
      const pc = (n: number) => (revenue ? n / revenue : null);
      const block = (title: string, g: string, sum: string): Row[] => [{ cells: [title, null, null], kind: "head" }, ...of(g).map((c): Row => ({ cells: [c.name, c.amount, pc(c.amount)] })), { cells: [sum, total(of(g)), pc(total(of(g)))], kind: "sub" }];
      const line = (name: string, n: number): Row => ({ cells: [name, n, pc(n)], kind: "total" });
      return report({ chart, notes: [basisNote(basis), exclusions], sections: [{ columns: [T("Item"), M("Amount"), P("% of revenue")], rows: [
        ...block("Revenue", "revenue", "Total revenue"), ...block("Cost of goods sold", "cogs", "Total cost of goods sold"), line("Gross profit", revenue - cogs),
        ...block("Operating expenses", "operating", "Total operating expenses"), line("Operating profit", revenue - cogs - operating),
        ...block("Other income", "other_income", "Total other income"), line("Profit before tax", revenue - cogs - operating + other), ...block("Taxes", "tax", "Total taxes"), line("Net profit", revenue - cogs - operating + other - tax),
      ] }] });
    }
    case "profit-loss": {
      const s = await summary(range.from, range.to);
      const [now, before, chart] = await Promise.all([cats(range.from, range.to), cats(s.prev_from, s.prev_to), profitChart()]);
      const side = (kind: "income" | "expense", title: string): Section => ({ title, empty: "Nothing recorded.", columns: [T("Category"), M("This period"), M("Previous period"), P("Change"), P("Share")], rows: [...merge(now, before, kind).map(({ name, a, b }): Row => ({ cells: [name, a, b, change(a, b), s[kind] ? a / s[kind] : null] })), { kind: "total", cells: [`Total ${title.toLowerCase()}`, s[kind], s[`prev_${kind}`], change(s[kind], s[`prev_${kind}`]), null] }] });
      const net = s.income - s.expense, prev = s.prev_income - s.prev_expense;
      return report({ chart, notes: [basisNote(basis), exclusions, `Previous period: ${periodText({ from: s.prev_from, to: s.prev_to })}.`], sections: [side("income", "Income"), side("expense", "Expenses"), { title: "Result", columns: [T(""), M("This period"), M("Previous period"), P("Change")], rows: [{ kind: "total", cells: [net < 0 ? "Net loss" : "Net profit", net, prev, change(net, prev)] }] }] });
    }
    case "cash-flow": {
      const f = must(await client.rpc("report_cash_flow", { p_business, p_from: range.from, p_to: range.to })) as unknown as CashFlow;
      const data = must(await client.rpc("report_cash_series", { p_business, p_from: range.from, p_to: range.to, p_grain: grain }));
      const inn = f.operating.filter((o) => o.type === "income"), out = f.operating.filter((o) => o.type === "expense"), ops = total(inn) - total(out);
      return report({
        basis: "Actual cash movements", notes: ["Built from account ledgers, so it always ends at your real cash balance. It is not a profit report: unpaid invoices and bills are left out.", "Transfers between your own accounts cancel out."],
        chart: { grain, data, series: [{ key: "inflow", name: "Cash in", color: "#2563EB" }, { key: "outflow", name: "Cash out", color: "#EF4444" }] },
        sections: [{ columns: [T("Item"), M("Amount")], rows: [
          { kind: "total", cells: ["Opening cash balance", f.opening] }, { kind: "head", cells: ["Operating activities", null] },
          ...inn.map((o): Row => ({ cells: [`Received: ${o.name}`, o.amount] })), ...out.map((o): Row => ({ cells: [`Paid: ${o.name}`, -o.amount] })), { kind: "sub", cells: ["Net cash from operations", ops] },
          { kind: "head", cells: ["Investing activities", null] }, { cells: ["Asset purchases", -f.asset_purchases] }, { kind: "sub", cells: ["Net cash from investing", -f.asset_purchases] },
          ...(f.new_account_balances ? [{ cells: ["Opening balances of accounts added in this period", f.new_account_balances] } as Row] : []),
          { kind: "sub", cells: ["Net change in cash", f.closing - f.opening] }, { kind: "total", cells: ["Closing cash balance", f.closing] },
        ] }],
      });
    }
    case "income": case "expenses": {
      const kind = type === "income" ? "income" : "expense";
      const list = (await cats(range.from, range.to, "cash")).filter((c) => c.kind === kind), sum = total(list);
      // Direct table access follows the reader's own transaction permissions.
      const rows = ctx.can("tx.read") ? await allRows((a, b) => { let q = client.from("transactions_view").select("transaction_date,number,description,category_name,party_name,amount").eq("business_id", p_business).eq("type", kind).gte("transaction_date", range.from).lte("transaction_date", range.to); if (branch) q = q.eq("branch_id", branch); return q.order("transaction_date").order("id").range(a, b); }) : null;
      return report({ basis: "Cash basis", notes: [basisNote("cash")], sections: [
        { title: "By category", empty: "Nothing recorded in this period.", columns: [T("Category"), { name: "Entries", type: "number" }, M("Amount"), P("Share")], rows: list.length ? [...list.map((c): Row => ({ cells: [c.name, c.entries, c.amount, sum ? c.amount / sum : null] })), { kind: "total", cells: ["Total", list.reduce((s, c) => s + c.entries, 0), sum, null] }] : [] },
        ...(rows ? [{ title: "Entries", empty: "Nothing recorded in this period.", columns: [T("Date"), T("Number"), T("Description"), T("Category"), T(kind === "income" ? "Customer" : "Supplier"), M("Amount")], rows: rows.map((r): Row => ({ cells: [date(r.transaction_date), r.number, r.description, r.category_name, r.party_name ?? "", r.amount] })) }] : []),
      ] });
    }
    case "receivables": case "payables": {
      const ar = type === "receivables", list = await allRows((a, b) => client.rpc("report_outstanding", { p_business, p_kind: ar ? "receivable" : "payable", p_from: range.from, p_to: range.to }).order("due_date").order("id").range(a, b));
      const open = list.filter((r) => r.remaining > 0), bucket = (a: number, b: number) => open.filter((r) => r.days_overdue >= a && r.days_overdue <= b).reduce((s, r) => s + r.remaining, 0), sum = open.reduce((s, r) => s + r.remaining, 0);
      return report({ period: `As of ${date(range.to)}`, notes: [`Includes everything still open on ${date(range.to)}, plus what was issued from ${date(range.from)} onwards.`, "These amounts are not cash until a payment is recorded."], sections: [
        { title: "By age", columns: [T("Age"), M("Remaining"), P("Share")], rows: [...([["Not yet due", 0, 0], ["1–30 days late", 1, 30], ["31–60 days late", 31, 60], ["61–90 days late", 61, 90], ["More than 90 days late", 91, 1e9]] as const).map(([n, a, b]): Row => ({ cells: [n, bucket(a, b), sum ? bucket(a, b) / sum : null] })), { kind: "total", cells: ["Total outstanding", sum, null] }] },
        { title: ar ? "Invoices" : "Bills", empty: "Nothing outstanding.", columns: [T(ar ? "Customer" : "Supplier"), T("Number"), T("Issued"), T("Due"), { name: "Days late", type: "number" }, M("Total"), M("Paid"), M("Remaining")], rows: list.length ? [...list.map((r): Row => ({ cells: [r.contact, r.number, date(r.issue_date), date(r.due_date), r.days_overdue, r.total, r.paid, r.remaining] })), { kind: "total", cells: ["Total", null, null, null, null, list.reduce((s, r) => s + r.total, 0), list.reduce((s, r) => s + r.paid, 0), sum] }] : [] },
      ] });
    }
    case "assets": {
      const list = await allRows((a, b) => client.from("assets").select("name,category,purchase_date,purchase_price,current_value,condition").eq("business_id", p_business).order("category").order("name").order("id").range(a, b));
      return report({ period: `As of ${date(ctx.today)}`, notes: ["Current values are estimates entered by your team. Depreciation is not calculated."], sections: [{ empty: "No assets recorded.", columns: [T("Asset"), T("Category"), T("Purchased"), T("Condition"), M("Purchase price"), M("Current value"), M("Difference")], rows: list.length ? [...list.map((a): Row => ({ cells: [a.name, a.category === "other" ? "Other assets" : label(a.category), date(a.purchase_date), label(a.condition), a.purchase_price, a.current_value, a.current_value - a.purchase_price] })), { kind: "total", cells: ["Total", null, null, null, list.reduce((s, a) => s + a.purchase_price, 0), list.reduce((s, a) => s + a.current_value, 0), list.reduce((s, a) => s + a.current_value - a.purchase_price, 0)] }] : [] }] });
    }
    case "monthly": {
      const s = await summary(range.from, range.to);
      const [now, before, chart, cash] = await Promise.all([cats(range.from, range.to), cats(s.prev_from, s.prev_to), profitChart(), client.rpc("report_cash_flow", { p_business, p_from: range.from, p_to: range.to })]);
      const f = must(cash) as unknown as CashFlow, net = s.income - s.expense, prev = s.prev_income - s.prev_expense;
      const row = (n: string, a: number, b: number, kind?: Row["kind"]): Row => ({ kind, cells: [n, a, b, change(a, b)] });
      return report({ period: monthName(range.from), chart, notes: [basisNote(basis), exclusions, ...(branch ? ["Cash figures cover the whole business, because accounts are not split by branch."] : []), `Compared with ${periodText({ from: s.prev_from, to: s.prev_to })}.`], sections: [
        { title: "Profit", columns: [T(""), M("This month"), M("Month before"), P("Change")], rows: [row("Income", s.income, s.prev_income), row("Expenses", s.expense, s.prev_expense), row("Net profit", net, prev, "total")] },
        { title: "Cash (actual movements)", columns: [T(""), M("Amount")], rows: [{ cells: ["Opening cash balance", f.opening] }, { cells: ["Net change", f.closing - f.opening] }, { kind: "total", cells: ["Closing cash balance", f.closing] }] },
        { title: "Largest expenses", empty: "No expenses.", columns: [T("Category"), M("This month"), M("Month before"), P("Change")], rows: merge(now, before, "expense").slice(0, 8).map((c) => row(c.name, c.a, c.b)) },
      ] });
    }
    case "annual": {
      const data = must(await client.rpc("report_profit_series", { p_business, p_basis: basis, p_from: range.from, p_to: range.to, p_grain: "month", p_branch }));
      const list = await cats(range.from, range.to), inc = data.reduce((s, d) => s + d.income, 0), exp = data.reduce((s, d) => s + d.expense, 0);
      const by = (kind: string, sum: number): Row[] => list.filter((c) => c.kind === kind).map((c) => ({ cells: [c.name, c.amount, sum ? c.amount / sum : null] }));
      return report({ period: `Year ${range.from.slice(0, 4)}`, chart: { grain: "month", data, series: [{ key: "income", name: "Income", color: "#2563EB" }, { key: "expense", name: "Expenses", color: "#EF4444" }] }, notes: [basisNote(basis), exclusions], sections: [
        { title: "By month", columns: [T("Month"), M("Income"), M("Expenses"), M("Net profit"), P("Margin")], rows: [...data.map((d): Row => ({ cells: [monthName(d.bucket), d.income, d.expense, d.income - d.expense, d.income ? (d.income - d.expense) / d.income : null] })), { kind: "total", cells: ["Total", inc, exp, inc - exp, inc ? (inc - exp) / inc : null] }] },
        { title: "Income by category", empty: "No income.", columns: [T("Category"), M("Amount"), P("Share")], rows: by("income", inc) }, { title: "Expenses by category", empty: "No expenses.", columns: [T("Category"), M("Amount"), P("Share")], rows: by("expense", exp) },
      ] });
    }
    case "analytics": {
      const s = await summary(range.from, range.to);
      const [now, before, parties] = await Promise.all([cats(range.from, range.to), cats(s.prev_from, s.prev_to), client.rpc("report_parties", { p_business, p_basis: basis, p_from: range.from, p_to: range.to })]);
      const people = must(parties), top = (kind: string, sum: number): Row[] => people.filter((x) => x.kind === kind).slice(0, 10).map((x) => ({ cells: [x.name, x.entries, x.amount, sum ? x.amount / sum : null] }));
      const moves = (["income", "expense"] as const).flatMap((k) => merge(now, before, k).map((m) => ({ ...m, k }))).sort((x, y) => Math.abs(y.a - y.b) - Math.abs(x.a - x.b)).slice(0, 10);
      return report({ notes: [basisNote(basis), `Compared with ${periodText({ from: s.prev_from, to: s.prev_to })}.`], sections: [
        { title: "Biggest changes", empty: "Nothing recorded.", columns: [T("Category"), T("Type"), M("This period"), M("Previous period"), M("Difference"), P("Change")], rows: moves.map((m) => ({ cells: [m.name, label(m.k), m.a, m.b, m.a - m.b, change(m.a, m.b)] })) },
        { title: "Top customers", empty: "Add customer names to income to see this.", columns: [T("Customer"), { name: "Entries", type: "number" }, M("Income"), P("Share of income")], rows: top("income", s.income) },
        { title: "Top suppliers", empty: "Add supplier names to expenses to see this.", columns: [T("Supplier"), { name: "Entries", type: "number" }, M("Spending"), P("Share of expenses")], rows: top("expense", s.expense) },
      ] });
    }
  }
}

function merge(now: Cat[], before: Cat[], kind: "income" | "expense") {
  const m = new Map<string, { name: string; a: number; b: number }>();
  for (const c of now) if (c.kind === kind) m.set(c.category_id, { name: c.name, a: c.amount, b: 0 });
  for (const c of before) if (c.kind === kind) { const x = m.get(c.category_id); if (x) x.b = c.amount; else m.set(c.category_id, { name: c.name, a: 0, b: c.amount }); }
  return [...m.values()].sort((x, y) => y.a - x.a || y.b - x.b);
}

/** Monthly and annual reports work on whole months and years. */
export function reportRange(type: ReportType, q: Record<string, string | undefined>, today: string, resolve: (q: Record<string, string | undefined>, today: string) => Range): Range {
  if (type === "monthly") { const m = /^\d{4}-(0[1-9]|1[0-2])$/.test(q.month ?? "") ? q.month! : today.slice(0, 7); const from = `${m}-01`; const d = new Date(`${from}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + 1); return { preset: "custom", from, to: addDays(d.toISOString().slice(0, 10), -1) }; }
  if (type === "annual") { const y = /^20\d\d$/.test(q.year ?? "") ? q.year! : today.slice(0, 4); return { preset: "custom", from: `${y}-01-01`, to: `${y}-12-31` }; }
  return resolve(q, today);
}
