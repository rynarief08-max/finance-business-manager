import { History } from "lucide-react";
import { Card, EmptyState, PageHeader, Pagination, Table, Td, Th } from "@/components/ui";
import { pageHref, paging, requireAdmin } from "@/lib/admin";
import { date, label } from "@/lib/format";
export const metadata = { title: "Activity" };
export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const q = await searchParams, { client } = await requireAdmin(), { page, size, ...range } = paging(q.page, 50);
  const { data, error } = await client.rpc("admin_activity", range); if (error) throw error;
  return <><PageHeader title="Activity" description="What changed and who changed it, without amounts or descriptions." /><Card flush>{data.length ? <><Table label="Platform activity" head={<><Th>When</Th><Th>User</Th><Th>Action</Th><Th>Record</Th><Th>Business</Th></>}>{data.map((a) => <tr key={a.id}><Td className="num whitespace-nowrap text-muted">{date(a.created_at, undefined, true)}</Td><Td>{a.actor ?? "System"}</Td><Td>{label(a.action)}</Td><Td>{label(a.entity)}</Td><Td>{a.business ?? "-"}</Td></tr>)}</Table><Pagination page={page} size={size} total={Number(data[0].total_count)} href={pageHref(q)} /></> : <EmptyState icon={History} title="No activity yet" />}</Card></>;
}
