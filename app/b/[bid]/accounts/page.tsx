import Link from "next/link";
import { WalletCards } from "lucide-react";
import { AccountButton } from "@/components/account-form";
import { TransactionButton } from "@/components/transaction-form";
import { EmptyState, PageHeader, cx } from "@/components/ui";
import { getContext } from "@/lib/context";
import { label, money } from "@/lib/format";
import { formOptions } from "@/lib/options";
import { db } from "@/lib/supabase/server";
export const metadata = { title: "Cash accounts" };

export default async function Page({ params }: { params: Promise<{ bid: string }> }) {
  const ctx = await getContext((await params).bid, "accounts.read");
  const cur = ctx.business.currency;
  const [{ data }, options] = await Promise.all([(await db()).from("financial_accounts").select("*").eq("business_id", ctx.bid).order("created_at"), formOptions(ctx)]);
  const active = data?.filter((a) => !a.archived_at) ?? [], archived = data?.filter((a) => a.archived_at) ?? [];
  const tile = (a: (typeof active)[number]) => (
    <li key={a.id} className="card relative p-5 transition-shadow hover:shadow-md"><div className="flex items-start justify-between gap-3"><Link href={`/b/${ctx.bid}/accounts/${a.id}`} className="font-medium after:absolute after:inset-0 after:rounded-xl">{a.name}</Link><span className="text-xs text-muted">{label(a.type)}</span></div>
      <p className={cx("num mt-4 text-xl font-semibold", a.current_balance < 0 && "text-bad-ink")}>{money(a.current_balance, cur)}</p><p className="mt-1 truncate text-xs text-muted">{[a.institution, a.account_number].filter(Boolean).join(" · ") || "\u00a0"}</p></li>
  );
  return (
    <>
      <PageHeader title="Cash accounts" description={active.length ? <>Total balance <strong className="num font-semibold text-ink">{money(active.reduce((s, a) => s + a.current_balance, 0), cur)}</strong></> : "Cash, bank accounts and e-wallets."}>
        {ctx.can("tx.write") && active.length > 1 && <TransactionButton kind="transfer" options={options} variant="secondary" />}
        {ctx.can("accounts.write") && <AccountButton bid={ctx.bid} currency={cur} today={ctx.today} />}
      </PageHeader>
      {active.length ? <ul className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">{active.map(tile)}</ul> : <div className="card"><EmptyState icon={WalletCards} title="No accounts yet" action={ctx.can("accounts.write") && <AccountButton bid={ctx.bid} currency={cur} today={ctx.today} />}>Add the places your business keeps money, so every transaction has a home.</EmptyState></div>}
      {archived.length > 0 && <><h2 className="mt-10 mb-4 font-semibold">Archived</h2><ul className="grid gap-4 opacity-75 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">{archived.map(tile)}</ul></>}
    </>
  );
}
