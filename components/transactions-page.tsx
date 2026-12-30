import Link from "next/link";
import { ChevronDown, ChevronUp, Download, Paperclip, ReceiptText } from "lucide-react";
import { deleteAttachment, deleteTransaction } from "@/actions/books";
import type { Context } from "@/lib/context";
import { date, label, money, paymentMethods } from "@/lib/format";
import { formOptions } from "@/lib/options";
import { resolveRange } from "@/lib/range";
import { db } from "@/lib/supabase/server";
import { ViewDrawer } from "./client";
import { DrawerAction } from "./drawer-action";
import { ClearFilters, FilterSelect, RangePicker, SearchBox } from "./filters";
import { TransactionButton, type Entry } from "./transaction-form";
import { Card, Detail, EmptyState, LinkButton, PageHeader, Pagination, Status, Table, Td, Th, cx } from "./ui";
import { filterTransactions, type TxQuery } from "@/lib/transactions";

const SIZE = 25;
const copy = {
  all: ["Transactions", "Every movement of money: income, expenses, transfers and asset purchases."],
  income: ["Income", "Money your business received."],
  expense: ["Expenses", "Money your business spent."],
} as const;

export async function TransactionsPage({ ctx, type, q }: { ctx: Context; type: "all" | "income" | "expense"; q: TxQuery & { page?: string; view?: string } }) {
  const client = await db();
  const base = `/b/${ctx.bid}/${type === "all" ? "transactions" : type === "income" ? "income" : "expenses"}`;
  const page = Math.max(1, Number.parseInt(q.page ?? "1") || 1);
  const range = q.range || q.from ? resolveRange(q, ctx.today) : null;
  const sort = q.sort === "amount" ? "amount" : "transaction_date", asc = q.dir === "asc";
  const [options, { data: rows, count }] = await Promise.all([
    formOptions(ctx),
    filterTransactions(client.from("transactions_view").select("*", { count: "exact" }), ctx, { ...q, type: type === "all" ? q.type : type }, range)
      .order(sort, { ascending: asc }).order("created_at", { ascending: false }).order("id").range((page - 1) * SIZE, page * SIZE - 1),
  ]);
  const cur = ctx.business.currency;
  const url = (over: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams(); for (const [k, v] of Object.entries({ ...q, ...over })) if (v) p.set(k, String(v)); return p.size ? `${base}?${p}` : base;
  };
  const sortHead = (key: string, name: string, right?: boolean, extra?: string) => {
    const on = sort === key;
    return <Th className={cx(right && "text-right", extra)} aria-sort={on ? (asc ? "ascending" : "descending") : "none"}><Link scroll={false} className={cx("inline-flex items-center gap-1 rounded hover:text-ink", on && "text-ink")} href={url({ sort: key, dir: on && !asc ? "asc" : "desc", page: undefined, view: undefined })}>{name}{on && (asc ? <ChevronUp className="size-3.5" aria-hidden /> : <ChevronDown className="size-3.5" aria-hidden />)}</Link></Th>;
  };
  const cats = options.categories.filter((c) => type === "all" || c.kind === type);
  const write = ctx.can("tx.write"), add = ctx.can("income.create");
  const filtered = ["q", "range", "from", "category", "method", "type", "account"].some((k) => q[k as keyof typeof q]);
  const [title, description] = copy[type];
  const exportQuery = new URLSearchParams(Object.entries({ ...q, page: "", view: "", type: type === "all" ? q.type ?? "" : type }).filter(([, v]) => v) as [string, string][]);
  return (
    <>
      <PageHeader title={title} description={description}>
        {ctx.can("export") && <LinkButton prefetch={false} variant="secondary" href={`/api/export?business=${ctx.bid}&report=transactions&format=xlsx&${exportQuery}`}><Download className="size-4" aria-hidden />Excel</LinkButton>}
        {ctx.can("export") && <LinkButton prefetch={false} variant="secondary" href={`/api/export?business=${ctx.bid}&report=transactions&format=pdf&${exportQuery}`}><Download className="size-4" aria-hidden />PDF</LinkButton>}
        {type === "all" && write && <TransactionButton kind="transfer" options={options} variant="secondary" />}
        {type !== "income" && write && <TransactionButton kind="expense" options={options} variant={type === "all" ? "secondary" : "primary"} />}
        {type !== "expense" && add && <TransactionButton kind="income" options={options} />}
      </PageHeader>
      <Card flush>
        <div className="flex flex-wrap gap-2 border-b p-4 max-sm:[&>select]:w-[calc(50%-0.25rem)]">
          <SearchBox placeholder="Search transactions" />
          <RangePicker allowAll value={range?.preset ?? ""} from={range?.from ?? ""} to={range?.to ?? ""} />
          {type === "all" && <FilterSelect name="type" label="Type" all="All types" options={["income", "expense", "transfer", "asset_purchase"].map((t) => ({ value: t, label: label(t) }))} />}
          <FilterSelect name="category" label="Category" all="All categories" options={cats.map((c) => ({ value: c.id, label: c.name }))} />
          <FilterSelect name="method" label="Payment method" all="All methods" options={paymentMethods.map((m) => ({ value: m, label: label(m) }))} />
          <ClearFilters keys={["q", "range", "from", "category", "method", "type", "account", "sort"]} />
        </div>
        {rows?.length ? (
          <Table label={title} head={<>{sortHead("transaction_date", "Date", false, "max-sm:hidden")}<Th>Description</Th><Th className="hidden md:table-cell">{type === "all" ? "Type" : "Category"}</Th><Th className="hidden lg:table-cell">Account</Th><Th className="hidden xl:table-cell">Method</Th>{sortHead("amount", "Amount", true)}</>}>
            {rows.map((t) => (
              <tr key={t.id} className="relative hover:bg-slate-50">
                <Td className="num whitespace-nowrap text-muted max-sm:hidden">{date(t.transaction_date)}</Td>
                <Td className="max-w-44 sm:max-w-72"><Link scroll={false} href={url({ view: t.id! })} className="block truncate font-medium after:absolute after:inset-0">{t.description}</Link><span className="flex items-center gap-1.5 truncate text-xs text-muted"><span className="sm:hidden">{date(t.transaction_date)}</span><span className="max-sm:hidden">{t.number}</span>{t.party_name && ` · ${t.party_name}`}{t.has_attachment && <Paperclip className="size-3 shrink-0" aria-label="Has attachment" />}</span></Td>
                <Td className="hidden md:table-cell">{type === "all" ? <Status value={t.type!} /> : t.category_name}</Td>
                <Td className="hidden text-muted lg:table-cell">{t.account_name ?? "-"}{t.to_account_name && ` → ${t.to_account_name}`}</Td>
                <Td className="hidden text-muted xl:table-cell">{label(t.payment_method)}</Td>
                <Td className={cx("num text-right font-medium whitespace-nowrap", t.type === "income" && "text-good-ink")}>{t.type === "income" ? "+" : t.type === "transfer" ? "" : "−"}{money(t.amount!, cur)}</Td>
              </tr>
            ))}
          </Table>
        ) : filtered ? <EmptyState icon={ReceiptText} title="Nothing matches these filters">Try a wider period or clear the filters.</EmptyState>
          : <EmptyState icon={ReceiptText} title={type === "expense" ? "No expenses yet" : type === "income" ? "No income yet" : "No transactions yet"} action={type === "expense" ? write && <TransactionButton kind="expense" options={options} /> : add && <TransactionButton kind="income" options={options} />}>Entries appear here as soon as you record them.</EmptyState>}
        <Pagination page={page} size={SIZE} total={count ?? 0} href={(p) => url({ page: p, view: undefined })} />
      </Card>
      {q.view && <TransactionDrawer ctx={ctx} id={q.view} />}
    </>
  );
}

export async function TransactionDrawer({ ctx, id }: { ctx: Context; id: string }) {
  const client = await db();
  const [{ data: t }, { data: files }, options] = await Promise.all([
    client.from("transactions_view").select("*").eq("id", id).eq("business_id", ctx.bid).maybeSingle(),
    client.from("transaction_attachments").select("id,file_name").eq("transaction_id", id).order("created_at"), formOptions(ctx),
  ]);
  if (!t) return <ViewDrawer title="Transaction"><p className="text-sm text-muted">This transaction was deleted, or you do not have access to it.</p></ViewDrawer>;
  const own = t.source === "manual" || t.source === "demo", write = ctx.can("tx.write");
  const parent = { receivable_payment: ["receivables", "receivable"], payable_payment: ["payables", "bill"], asset: ["assets", "asset"] }[t.source ?? ""];
  return (
    <ViewDrawer title={t.number!}>
      <div className="flex items-center justify-between gap-3"><p className="num text-2xl font-semibold">{money(t.amount!, ctx.business.currency)}</p><Status value={t.type!} /></div>
      <div className="mt-4"><Detail rows={[
        ["Date", date(t.transaction_date)], ["Description", t.description], ...(t.category_name ? [["Category", t.category_name] as [string, string]] : []),
        [t.type === "transfer" ? "From account" : "Cash account", t.account_name ?? "-"], ...(t.type === "transfer" ? [["To account", t.to_account_name ?? "-"] as [string, string]] : []),
        ["Payment method", label(t.payment_method)], ...(t.type === "income" || t.type === "expense" ? [[t.type === "income" ? "Customer" : "Supplier", t.party_name] as [string, string | null]] : []),
        ["Reference", t.reference], ...(t.branch_name ? [["Branch", t.branch_name] as [string, string]] : []), ["Notes", t.notes], ["Created by", `${t.created_by_name ?? "-"}, ${date(t.created_at, ctx.business.timezone, true)}`],
      ]} /></div>
      <h3 className="mt-5 mb-2 text-sm font-semibold">Attachments</h3>
      {files?.length ? <ul className="space-y-2">{files.map((f) => <li key={f.id} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"><a className="min-w-0 truncate font-medium text-brand hover:underline" target="_blank" rel="noreferrer" href={`/api/files?kind=transaction&id=${f.id}`}>{f.file_name}</a>{write && <DrawerAction label="Remove" title="Remove this attachment?" body="The file is deleted for good." confirm="Remove" action={deleteAttachment.bind(null, f.id)} stay />}</li>)}</ul> : <p className="text-sm text-muted">None. Use Edit to add a receipt.</p>}
      {write && <div className="mt-6 flex gap-2 border-t pt-4">
        {own ? <><TransactionButton kind={t.type as "income"} options={options} entry={t as Entry} variant="secondary" /><DrawerAction label="Delete" title="Delete this transaction?" body="The account balance goes back to what it was before. A copy stays in the activity log." confirm="Delete" action={deleteTransaction.bind(null, t.id!)} /></>
          : parent && <p className="text-sm text-muted">This entry was created by {parent[1] === "asset" ? "an" : "a"} {parent[1]}. <Link className="font-medium text-brand hover:underline" href={`/b/${ctx.bid}/${parent[0]}`}>Manage it there</Link></p>}
      </div>}
    </ViewDrawer>
  );
}
