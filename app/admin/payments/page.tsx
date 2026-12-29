import { ReceiptText } from "lucide-react";
import { FilterSelect } from "@/components/filters";
import { Card, EmptyState, PageHeader, Pagination, Status, Table, Td, Th } from "@/components/ui";
import { pageHref, paging, requireAdmin } from "@/lib/admin";
import { date, label, money } from "@/lib/format";
export const metadata = { title: "Payments" };
export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const q = await searchParams, { client } = await requireAdmin(), { page, size, ...range } = paging(q.page);
  const { data, error } = await client.rpc("admin_payments", { p_status: q.status ?? "", ...range }); if (error) throw error;
  return <><PageHeader title="Payments"><FilterSelect name="status" label="Status" options={["paid", "pending", "failed", "expired", "refunded"].map((v) => ({ value: v, label: label(v) }))} /></PageHeader><Card flush>{data.length ? <><Table label="Payments" head={<><Th>Invoice</Th><Th>User</Th><Th>Plan</Th><Th className="text-right">Amount</Th><Th>Method</Th><Th>Status</Th></>}>{data.map((i) => <tr key={i.id}><Td><span className="font-medium">{i.order_id}</span><span className="block text-xs text-muted">{date(i.paid_at ?? i.created_at, undefined, true)}</span></Td><Td>{i.email}</Td><Td>{i.plan}<span className="block text-xs text-muted">{label(i.kind)}</span></Td><Td className="num text-right whitespace-nowrap">{money(i.amount)}</Td><Td>{label(i.payment_type)}</Td><Td><Status value={i.status} /></Td></tr>)}</Table><Pagination page={page} size={size} total={Number(data[0].total_count)} href={pageHref(q)} /></> : <EmptyState icon={ReceiptText} title="No payments here" />}</Card></>;
}
