import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ReceiptText } from "lucide-react";
import { AccountButton, ArchiveButton } from "@/components/account-form";
import { TransactionButton } from "@/components/transaction-form";
import { TransactionDrawer } from "@/components/transactions-page";
import { Badge, Card, EmptyState, PageHeader, Pagination, Status, Table, Td, Th, cx } from "@/components/ui";
import { getContext } from "@/lib/context";
import { date, label, money } from "@/lib/format";
import { formOptions } from "@/lib/options";
import { db } from "@/lib/supabase/server";
export const metadata = { title: "Account history" };
const SIZE = 25;

export default async function Page({ params, searchParams }: { params: Promise<{ bid: string; id: string }>; searchParams: Promise<{ page?: string; view?: string }> }) {
  const { bid, id } = await params, q = await searchParams;
  const ctx = await getContext(bid, "accounts.read");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const page = Math.max(1, Number.parseInt(q.page ?? "1") || 1), client = await db(), cur = ctx.business.currency;
  const { data: a } = await client.from("financial_accounts").select("*").eq("id", id).eq("business_id", bid).maybeSingle();
  if (!a) notFound();
  const [{ data: rows }, options] = await Promise.all([client.rpc("account_history", { p_account: id, p_limit: SIZE, p_offset: (page - 1) * SIZE }), formOptions(ctx)]);
  const base = `/b/${bid}/accounts/${id}`;
  return (
    <>
      <Link href={`/b/${bid}/accounts`} className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="size-4" aria-hidden />Cash accounts</Link>
      <PageHeader title={a.name} description={[label(a.type), a.institution, a.account_number].filter(Boolean).join(" · ")}>
        {ctx.can("accounts.write") && <><ArchiveButton id={id} archived={Boolean(a.archived_at)} />{!a.archived_at && <AccountButton bid={bid} currency={cur} today={ctx.today} account={a} />}</>}
        {ctx.can("tx.write") && !a.archived_at && options.accounts.length > 1 && <TransactionButton kind="transfer" options={options} from={id} />}
      </PageHeader>
      <div className="card mb-6 p-5"><p className="text-sm text-muted">Balance {a.archived_at && <Badge>Archived</Badge>}</p><p className={cx("num mt-1 text-3xl font-semibold tracking-tight", a.current_balance < 0 && "text-bad-ink")}>{money(a.current_balance, cur)}</p></div>
      <Card flush title="History">
        {rows?.length ? <div className="border-t"><Table label="Account history" head={<><Th className="max-sm:hidden">Date</Th><Th>Description</Th><Th className="hidden md:table-cell">Type</Th><Th className="text-right">Amount</Th><Th className="text-right max-sm:hidden">Balance</Th></>}>
          {rows.map((r) => <tr key={r.entry_id} className="relative hover:bg-slate-50"><Td className="num whitespace-nowrap text-muted max-sm:hidden">{date(r.entry_date)}</Td><Td className="max-w-44 sm:max-w-72">{r.transaction_id ? <Link scroll={false} href={`${base}?page=${page}&view=${r.transaction_id}`} className="block truncate font-medium after:absolute after:inset-0">{r.description}</Link> : <span className="font-medium">{r.description}</span>}<span className="text-xs text-muted"><span className="sm:hidden">{date(r.entry_date)}</span><span className="max-sm:hidden">{r.number}</span></span></Td><Td className="hidden md:table-cell"><Status value={r.type} /></Td>
            <Td className={cx("num text-right font-medium whitespace-nowrap", r.direction === "debit" && "text-good-ink")}>{r.direction === "debit" ? "+" : "−"}{money(r.amount, cur)}<span className="block text-xs font-normal text-muted sm:hidden">Balance {money(r.running_balance, cur)}</span></Td><Td className="num text-right max-sm:hidden whitespace-nowrap text-muted">{money(r.running_balance, cur)}</Td></tr>)}
        </Table></div> : <EmptyState icon={ReceiptText} title="No movements yet">Transactions using this account appear here with a running balance.</EmptyState>}
        <Pagination page={page} size={SIZE} total={Number(rows?.[0]?.total_count ?? 0)} href={(p) => `${base}?page=${p}`} />
      </Card>
      {q.view && ctx.can("tx.read") && <TransactionDrawer ctx={ctx} id={q.view} />}
    </>
  );
}
