import Link from "next/link";
import { FileInput, UsersRound } from "lucide-react";
import { deleteDebt, voidPayment, type DebtKind } from "@/actions/books";
import type { Context } from "@/lib/context";
import { date, label, money } from "@/lib/format";
import { formOptions } from "@/lib/options";
import { allRows } from "@/lib/reports/build";
import { db } from "@/lib/supabase/server";
import { ViewDrawer } from "./client";
import { ContactButton, RemoveContact } from "./contact-form";
import { DebtButton, PaymentButton, type DebtRow } from "./debt-forms";
import { DrawerAction } from "./drawer-action";
import { ClearFilters, FilterSelect, SearchBox } from "./filters";
import { Badge, Card, Detail, EmptyState, LinkButton, Notice, PageHeader, Pagination, Status, Table, Td, Th, Upgrade, cx } from "./ui";

const SIZE = 25;
export async function DebtsPage({ ctx, kind, q }: { ctx: Context; kind: DebtKind; q: Record<string, string> }) {
  const ar = kind === "receivable", slug = ar ? "receivables" : "payables", base = `/b/${ctx.bid}/${slug}`, cur = ctx.business.currency;
  const people = ar ? "customers" : "suppliers", tab = q.tab === "contacts" && ctx.can("contacts.read") ? "contacts" : "list";
  const client = await db(), page = Math.max(1, Number.parseInt(q.page ?? "1") || 1);
  const view = ar ? "receivables_view" : "payables_view";
  const like = q.q ? `%${q.q.slice(0, 100).replace(/[\\%_]/g, "\\$&")}%` : null;
  const title = ar ? "Receivables" : "Payables", owner = ctx.role === "owner", included = ctx.has("receivables");
  const { count: any } = await client.from(slug).select("id", { count: "exact", head: true }).eq("business_id", ctx.bid);
  if (!included && !any && tab === "list") return <><PageHeader title={title} /><Upgrade bid={ctx.bid} owner={owner} title={`${title} are part of the full version`}>{ar ? "Track invoices, partial payments and due dates for every customer." : "Track supplier bills, partial payments and due dates."}</Upgrade></>;
  const tabs = ctx.can("contacts.read") && (
    <nav aria-label="Sections" className="mb-5 flex gap-1 border-b text-sm font-medium">{[["list", title], ["contacts", ar ? "Customers" : "Suppliers"]].map(([k, n]) => <Link key={k} href={k === "list" ? base : `${base}?tab=contacts`} aria-current={tab === k ? "page" : undefined} className={cx("-mb-px border-b-2 px-3 py-2.5", tab === k ? "border-brand text-ink" : "border-transparent text-muted hover:text-ink")}>{n}</Link>)}</nav>
  );
  const url = (over: Record<string, string | number | undefined>) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries({ ...q, ...over })) if (v) p.set(k, String(v)); return p.size ? `${base}?${p}` : base; };

  if (tab === "contacts") {
    let cq = client.from(people).select("*", { count: "exact" }).eq("business_id", ctx.bid).is("deleted_at", null);
    if (like) cq = cq.ilike("name", like);
    const { data, count } = await cq.order("name").range((page - 1) * SIZE, page * SIZE - 1);
    const write = ctx.can("contacts.write");
    return (
      <><PageHeader title={title}>{write && <ContactButton kind={people} bid={ctx.bid} />}</PageHeader>{tabs}
        <Card flush><div className="border-b p-4"><SearchBox placeholder={`Search ${people}`} /></div>
          {data?.length ? <Table label={people} head={<><Th>Name</Th><Th>Phone</Th><Th className="hidden md:table-cell">Email</Th><Th className="hidden lg:table-cell">Address</Th>{write && <Th><span className="sr-only">Actions</span></Th>}</>}>{data.map((c) => <tr key={c.id}><Td className="font-medium">{c.name}</Td><Td className="whitespace-nowrap">{c.phone ? <a className="text-brand hover:underline" href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}>{c.phone}</a> : "-"}</Td><Td className="hidden md:table-cell">{c.email ?? "-"}</Td><Td className="hidden max-w-64 truncate text-muted lg:table-cell">{c.address ?? "-"}</Td>{write && <Td className="text-right whitespace-nowrap"><ContactButton kind={people} bid={ctx.bid} contact={c} /><RemoveContact kind={people} id={c.id} name={c.name} /></Td>}</tr>)}</Table>
            : <EmptyState icon={UsersRound} title={like ? "No one matches that search" : `No ${people} yet`}>{like ? "Try a different name." : "Names you type on transactions are saved here too."}</EmptyState>}
          <Pagination page={page} size={SIZE} total={count ?? 0} href={(p) => url({ page: p })} /></Card></>
    );
  }

  // Both views have the same shape; the cast lets one component serve them.
  let lq = client.from(view as "receivables_view").select("*", { count: "exact" }).eq("business_id", ctx.bid);
  if (["unpaid", "partially_paid", "paid", "overdue"].includes(q.status)) lq = lq.eq("status", q.status);
  if (like) { const safe = like.replace(/["\\]/g, "\\$&"); lq = lq.or(`contact_name.ilike."${safe}",number.ilike."${safe}"`); }
  const [{ data: rows, count }, open, options] = await Promise.all([
    lq.order("due_date", { ascending: q.status !== "paid" }).order("id").range((page - 1) * SIZE, page * SIZE - 1),
    allRows((a, b) => client.from(view as "receivables_view").select("remaining,status").eq("business_id", ctx.bid).neq("status", "paid").order("id").range(a, b)), formOptions(ctx),
  ]);
  const write = ctx.can(`${slug}.write` as "receivables.write");
  const sum = (f: (r: { status: string | null }) => boolean) => open.filter(f).reduce((s, r) => s + (r.remaining ?? 0), 0);
  const overdue = sum((r) => r.status === "overdue");
  return (
    <>
      <PageHeader title={title} description={ar ? "Money customers owe you." : "Money you owe suppliers."}>{write && <DebtButton kind={kind} options={options} />}</PageHeader>
      {!included && <Notice tone="warn" action={owner && <LinkButton size="sm" variant="secondary" href={`/b/${ctx.bid}/subscription`}>See the full version</LinkButton>}>These records are read-only until the full version is bought.</Notice>}
      {tabs}
      <dl className="mb-6 grid gap-4 grid-cols-1 sm:grid-cols-3">{[["Outstanding", sum(() => true), false], ["Overdue", overdue, overdue > 0], ["Not yet due", sum((r) => r.status !== "overdue"), false]].map(([k, v, bad]) => <div key={String(k)} className="card p-5"><dt className="text-sm text-muted">{k}</dt><dd className={cx("num mt-1 text-xl font-semibold", Boolean(bad) && "text-bad-ink")}>{money(v as number, cur)}</dd></div>)}</dl>
      <Card flush>
        <div className="flex flex-wrap gap-2 border-b p-4"><SearchBox placeholder={ar ? "Search customer or invoice" : "Search supplier or bill"} /><FilterSelect name="status" label="Status" all="All statuses" options={["unpaid", "partially_paid", "overdue", "paid"].map((s) => ({ value: s, label: label(s) }))} /><ClearFilters keys={["q", "status"]} /></div>
        {rows?.length ? <Table label={title} head={<><Th>{ar ? "Customer" : "Supplier"}</Th><Th className="max-sm:hidden">Due</Th><Th className="max-sm:hidden">Status</Th><Th className="hidden text-right md:table-cell">Total</Th><Th className="hidden text-right lg:table-cell">Paid</Th><Th className="text-right">Remaining</Th></>}>
          {rows.map((r) => <tr key={r.id} className="relative hover:bg-slate-50"><Td className="max-w-44 sm:max-w-64"><Link scroll={false} href={url({ view: r.id! })} className="block truncate font-medium after:absolute after:inset-0">{r.contact_name}</Link><span className="text-xs text-muted max-sm:hidden">{r.number}</span><span className={cx("text-xs sm:hidden", r.status === "overdue" ? "text-bad-ink" : "text-muted")}>Due {date(r.due_date)}</span></Td>
            <Td className="whitespace-nowrap max-sm:hidden"><span className="num">{date(r.due_date)}</span>{r.status === "overdue" && <span className="block text-xs text-bad-ink">{r.days_overdue} {r.days_overdue === 1 ? "day" : "days"} late</span>}</Td><Td className="max-sm:hidden"><Status value={r.status!} /></Td>
            <Td className="num hidden text-right whitespace-nowrap text-muted md:table-cell">{money(r.total_amount!, cur)}</Td><Td className="num hidden text-right whitespace-nowrap text-muted lg:table-cell">{money(r.amount_paid!, cur)}</Td><Td className="num text-right font-medium whitespace-nowrap">{money(r.remaining!, cur)}<span className="mt-1 block sm:hidden"><Status value={r.status!} /></span></Td></tr>)}
        </Table> : <EmptyState icon={FileInput} title={q.q || q.status ? "Nothing matches these filters" : ar ? "No receivables yet" : "No bills yet"} action={!(q.q || q.status) && write && <DebtButton kind={kind} options={options} />}>{q.q || q.status ? "Clear the filters to see everything." : ar ? "Add an invoice when a customer will pay later." : "Add a bill when you will pay a supplier later."}</EmptyState>}
        <Pagination page={page} size={SIZE} total={count ?? 0} href={(p) => url({ page: p, view: undefined })} />
      </Card>
      {q.view && <DebtDrawer ctx={ctx} kind={kind} id={q.view} write={write} />}
    </>
  );
}

async function DebtDrawer({ ctx, kind, id, write }: { ctx: Context; kind: DebtKind; id: string; write: boolean }) {
  const ar = kind === "receivable", client = await db(), cur = ctx.business.currency;
  const [{ data: r }, pays, options] = await Promise.all([
    client.from((ar ? "receivables_view" : "payables_view") as "receivables_view").select("*").eq("id", id).eq("business_id", ctx.bid).maybeSingle(),
    ar ? client.from("receivable_payments").select("id,amount,payment_date,notes,voided_at").eq("receivable_id", id).order("payment_date").order("created_at") : client.from("payable_payments").select("id,amount,payment_date,notes,voided_at").eq("payable_id", id).order("payment_date").order("created_at"),
    formOptions(ctx),
  ]);
  if (!r) return <ViewDrawer title="Not found"><p className="text-sm text-muted">This record was deleted.</p></ViewDrawer>;
  const row = r as DebtRow;
  return (
    <ViewDrawer title={r.number!}>
      <div className="flex items-start justify-between gap-3"><div><p className="text-sm text-muted">Remaining</p><p className="num text-2xl font-semibold">{money(r.remaining!, cur)}</p></div><Status value={r.status!} /></div>
      {write && <div className="mt-4 flex flex-wrap gap-2">{r.remaining! > 0 && <PaymentButton kind={kind} options={options} row={row} />}<DebtButton kind={kind} options={options} row={row} />{r.amount_paid === 0 && <DrawerAction label="Delete" title={`Delete ${r.number}?`} body="It has no payments, so your cash balance does not change." confirm="Delete" action={deleteDebt.bind(null, kind, id)} />}</div>}
      <div className="mt-4"><Detail rows={[[ar ? "Customer" : "Supplier", r.contact_name], ["Phone", r.contact_phone], ["Total amount", money(r.total_amount!, cur)], ["Amount paid", money(r.amount_paid!, cur)], ["Issue date", date(r.issue_date)], ["Due date", date(r.due_date)], ["Category", options.categories.find((c) => c.id === r.category_id)?.name], ["Notes", r.notes]]} /></div>
      <h3 className="mt-6 mb-2 text-sm font-semibold">Payment history</h3>
      {pays.data?.length ? <ul className="divide-y rounded-lg border">{pays.data.map((p) => <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"><div className="min-w-0"><span className={cx("num font-medium", p.voided_at && "text-muted line-through")}>{money(p.amount, cur)}</span> {p.voided_at && <Badge>Voided</Badge>}<span className="block truncate text-xs text-muted">{date(p.payment_date)}{p.notes && ` · ${p.notes}`}</span></div>{write && !p.voided_at && <DrawerAction stay label="Void" title="Void this payment?" body="The amount becomes outstanding again and the account balance is reversed. The payment stays in this history, marked as voided." confirm="Void payment" action={voidPayment.bind(null, kind, p.id)} />}</li>)}</ul> : <p className="text-sm text-muted">No payments recorded.</p>}
    </ViewDrawer>
  );
}
