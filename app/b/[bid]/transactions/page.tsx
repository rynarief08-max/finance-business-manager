import { redirect } from "next/navigation";
import { TransactionsPage } from "@/components/transactions-page";
import { getContext, homePath } from "@/lib/context";
export const metadata = { title: "Transactions" };
export default async function Page({ params, searchParams }: { params: Promise<{ bid: string }>; searchParams: Promise<Record<string, string>> }) {
  const ctx = await getContext((await params).bid);
  if (!ctx.can("tx.read") && !ctx.can("tx.read_own")) redirect(homePath(ctx));
  return <TransactionsPage ctx={ctx} type="all" q={await searchParams} />;
}
