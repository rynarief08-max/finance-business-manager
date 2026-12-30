import type { NextRequest } from "next/server";
import { loadContext } from "@/lib/context";
import { publicFile } from "@/lib/env";
import { date, label } from "@/lib/format";
import { resolveRange } from "@/lib/range";
import { TooManyRows, allRows, buildReport, needs, periodText, reportRange, reportTypes, type Report, type ReportType } from "@/lib/reports/build";
import { toExcel, toPdf } from "@/lib/reports/files";
import { logError, withinLimit } from "@/lib/server";
import { db, getUser } from "@/lib/supabase/server";
import { filterTransactions, type TxQuery } from "@/lib/transactions";

export const maxDuration = 60;
const text = (m: string, status: number) => new Response(m, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

export async function GET(request: NextRequest) {
  const q = Object.fromEntries(request.nextUrl.searchParams) as Record<string, string>;
  const user = await getUser();
  if (!user) return text("Log in to download reports.", 401);
  const ctx = await loadContext(q.business ?? "");
  if (!ctx) return text("Business not found.", 404);
  // Checked by the database: the role must allow exports and the owner must have the full version.
  if (!ctx.can("export")) return text("Your role or free account does not include downloads.", 403);
  if (!(await withinLimit(`export:${user.id}`, 40, 600))) return text("Too many downloads. Please wait a few minutes.", 429);
  if (q.format !== "pdf" && q.format !== "xlsx") return text("Choose PDF or Excel.", 400);
  const client = await db();
  try {
    let report: Report;
    if (q.report === "transactions") {
      const range = q.range || q.from ? resolveRange(q, ctx.today) : null;
      const rows = await allRows((a, b) => filterTransactions(client.from("transactions_view").select("transaction_date,number,type,description,category_name,account_name,to_account_name,party_name,payment_method,reference,amount"), ctx, q as TxQuery, range).order("transaction_date").order("id").range(a, b));
      const sum = (t: string) => rows.filter((r) => r.type === t).reduce((s, r) => s + r.amount!, 0);
      const single = q.type === "income" || q.type === "expense";
      report = {
        title: q.type === "income" ? "Income records" : q.type === "expense" ? "Expense records" : "Transactions", basis: "", period: range ? periodText(range) : "All dates", notes: ["Transfers between your own accounts are listed but are not income or expenses."].filter(() => !single),
        sections: [{ empty: "No matching transactions.", columns: [{ name: "Date", type: "text" }, { name: "Number", type: "text" }, { name: "Type", type: "text" }, { name: "Description", type: "text" }, { name: "Category", type: "text" }, { name: "Account", type: "text" }, { name: "Party", type: "text" }, { name: "Method", type: "text" }, { name: "Amount", type: "money" }],
          rows: rows.length ? [...rows.map((r) => ({ cells: [date(r.transaction_date), r.number, label(r.type), r.description, r.category_name ?? "", r.account_name ? r.account_name + (r.to_account_name ? ` > ${r.to_account_name}` : "") : "", r.party_name ?? "", label(r.payment_method), r.amount] })),
            ...(["income", "expense"] as const).filter((t) => !single || q.type === t).map((t) => ({ kind: "total" as const, cells: [`Total ${label(t).toLowerCase()}`, null, null, null, null, null, null, null, sum(t)] }))] : [] }],
      };
    } else {
      if (!(q.report in reportTypes)) return text("Report not found.", 404);
      const type = q.report as ReportType, need = needs(type);
      if (!ctx.can("reports.read") || (need && !ctx.has(need))) return text("Your role or free account does not include this report.", 403);
      const branch = ctx.has("branches") && /^[0-9a-f-]{36}$/i.test(q.branch ?? "") ? q.branch : null;
      report = await buildReport(client, ctx, type, { range: reportRange(type, q, ctx.today, resolveRange), basis: q.basis === "cash" || q.basis === "accrual" ? q.basis : ctx.business.accounting_basis, branch });
      if (branch) { const { data } = await client.from("branches").select("name").eq("id", branch).eq("business_id", ctx.bid).maybeSingle(); if (data) report.notes.unshift(`Branch: ${data.name}.`); }
    }
    const name = `${ctx.business.name} ${report.title} ${ctx.today}`.replace(/[^\w\- ]/g, "").replace(/\s+/g, "-");
    const body = q.format === "xlsx" ? await toExcel(report, ctx.business) : toPdf(report, ctx.business, await logo(ctx.business.logo_path));
    return new Response(new Uint8Array(body), { headers: { "Content-Type": q.format === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${name}.${q.format}"`, "Cache-Control": "private, no-store" } });
  } catch (e) { if (e instanceof TooManyRows) return text(e.message, 413); await logError("export", e); return text("The file could not be created. Please try again.", 500); }
}

/** A missing or unsupported logo never blocks a report. */
async function logo(path: string | null) {
  const type = path?.endsWith(".png") ? "png" as const : path?.endsWith(".jpg") ? "jpeg" as const : null;
  if (!type) return null;
  try { const r = await fetch(publicFile(path)!, { signal: AbortSignal.timeout(5000) }); return r.ok ? { bytes: new Uint8Array(await r.arrayBuffer()), type } : null; } catch { return null; }
}
