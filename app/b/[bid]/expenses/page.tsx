import { redirect } from "next/navigation";
import { TransactionsPage } from "@/components/transactions-page";
import { getContext, homePath } from "@/lib/context";
export const metadata = { title: "Expenses" };
export default async function Page({ params, searchParams }: { params: Promise<{ bid: string }>; searchParams: Promise<Record<string, string>> }) {
  const ctx = await getContext((await params).bid);
  if (!ctx.can("tx.read")) redirect(homePath(ctx));
  return <TransactionsPage ctx={ctx} type="expense" q={await searchParams} />;
}
