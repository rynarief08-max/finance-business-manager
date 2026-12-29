import { DebtsPage } from "@/components/debts-page";
import { getContext } from "@/lib/context";
export const metadata = { title: "Receivables" };
export default async function Page({ params, searchParams }: { params: Promise<{ bid: string }>; searchParams: Promise<Record<string, string>> }) {
  return <DebtsPage ctx={await getContext((await params).bid, "receivables.read")} kind="receivable" q={await searchParams} />;
}
