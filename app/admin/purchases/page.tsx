import { CreditCard } from "lucide-react";
import { FilterSelect } from "@/components/filters";
import { Card, EmptyState, PageHeader, Pagination, Status, Table, Td, Th } from "@/components/ui";
import { pageHref, paging, requireAdmin } from "@/lib/admin";
import { date, label, money } from "@/lib/format";
export const metadata = { title: "Purchases" };
export default async function Page({ searchParams }: { searchParams: Promise<{ state?: string; page?: string }> }) {
  const q = await searchParams, { client } = await requireAdmin(), { page, size, ...range } = paging(q.page);
  const { data, error } = await client.rpc("admin_purchases", { p_state: q.state ?? "", ...range }); if (error) throw error;
  return <><PageHeader title="Purchases" description="One line per confirmed payment."><FilterSelect name="state" label="State" options={["active", "refunded"].map((v) => ({ value: v, label: label(v) }))} /></PageHeader><Card flush>{data.length ? <><Table label="Purchases" head={<><Th>User</Th><Th>Product</Th><Th className="text-right">Paid</Th><Th>Bought</Th><Th>State</Th></>}>{data.map((s) => <tr key={s.id}><Td>{s.email}</Td><Td className="font-medium">{s.product}</Td><Td className="num text-right whitespace-nowrap">{money(s.price_paid)}</Td><Td className="num whitespace-nowrap">{date(s.bought_at)}</Td><Td><Status value={s.state} /></Td></tr>)}</Table><Pagination page={page} size={size} total={Number(data[0].total_count)} href={pageHref(q)} /></> : <EmptyState icon={CreditCard} title="No purchases yet">Purchases appear after a confirmed payment.</EmptyState>}</Card></>;
}
