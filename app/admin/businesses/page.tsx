import { Building2 } from "lucide-react";
import { SearchBox } from "@/components/filters";
import { Card, EmptyState, PageHeader, Pagination, Table, Td, Th } from "@/components/ui";
import { pageHref, paging, requireAdmin } from "@/lib/admin";
import { date, number } from "@/lib/format";
export const metadata = { title: "Businesses" };
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const q = await searchParams, { client } = await requireAdmin(), { page, size, ...range } = paging(q.page);
  const { data, error } = await client.rpc("admin_businesses", { p_search: q.q ?? "", ...range }); if (error) throw error;
  return <><PageHeader title="Businesses" description="Counts only. Financial records stay private to each business."><SearchBox placeholder="Search business or owner" /></PageHeader><Card flush>{data.length ? <><Table label="Businesses" head={<><Th>Business</Th><Th>Owner</Th><Th>Product</Th><Th className="text-right">Members</Th><Th className="text-right">Transactions</Th><Th>Created</Th></>}>{data.map((b) => <tr key={b.id}><Td><span className="font-medium">{b.name}</span><span className="block text-xs text-muted">{b.category}</span></Td><Td>{b.owner_email}</Td><Td>{b.plan}</Td><Td className="num text-right">{b.members}</Td><Td className="num text-right">{number(b.transactions)}</Td><Td className="whitespace-nowrap">{date(b.created_at)}</Td></tr>)}</Table><Pagination page={page} size={size} total={Number(data[0].total_count)} href={pageHref(q)} /></> : <EmptyState icon={Building2} title="No businesses found" />}</Card></>;
}
