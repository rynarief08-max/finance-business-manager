import { CreditCard } from "lucide-react";
import { FilterSelect } from "@/components/filters";
import { Card, EmptyState, PageHeader, Pagination, Status, Table, Td, Th } from "@/components/ui";
import { pageHref, paging, requireAdmin } from "@/lib/admin";
import { date, label } from "@/lib/format";
export const metadata = { title: "Subscriptions" };
export default async function Page({ searchParams }: { searchParams: Promise<{ state?: string; page?: string }> }) {
  const q = await searchParams, { client } = await requireAdmin(), { page, size, ...range } = paging(q.page);
  const { data, error } = await client.rpc("admin_subscriptions", { p_state: q.state ?? "", ...range }); if (error) throw error;
  return <><PageHeader title="Subscriptions" description="One line per paid period."><FilterSelect name="state" label="State" options={["active", "upcoming", "cancelling", "expired", "replaced", "refunded"].map((v) => ({ value: v, label: label(v) }))} /></PageHeader><Card flush>{data.length ? <><Table label="Subscriptions" head={<><Th>User</Th><Th>Plan</Th><Th>Period</Th><Th>State</Th></>}>{data.map((s) => <tr key={s.id}><Td>{s.email}</Td><Td className="font-medium">{s.plan}</Td><Td className="num whitespace-nowrap">{date(s.period_start)} – {date(s.period_end)}</Td><Td><Status value={s.state} /></Td></tr>)}</Table><Pagination page={page} size={size} total={Number(data[0].total_count)} href={pageHref(q)} /></> : <EmptyState icon={CreditCard} title="No subscriptions here">Paid periods appear after a confirmed payment.</EmptyState>}</Card></>;
}
