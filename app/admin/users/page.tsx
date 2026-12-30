import { UsersRound } from "lucide-react";
import { SearchBox } from "@/components/filters";
import { Badge, Card, EmptyState, PageHeader, Pagination, Table, Td, Th } from "@/components/ui";
import { pageHref, paging, requireAdmin } from "@/lib/admin";
import { date } from "@/lib/format";
import { Suspend } from "../controls";
export const metadata = { title: "Users" };
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const q = await searchParams, { client } = await requireAdmin(), { page, size, ...range } = paging(q.page);
  const { data, error } = await client.rpc("admin_users", { p_search: q.q ?? "", ...range }); if (error) throw error;
  return <><PageHeader title="Users"><SearchBox placeholder="Search name or email" /></PageHeader><Card flush>{data.length ? <><Table label="Users" head={<><Th>User</Th><Th>Product</Th><Th className="text-right">Businesses</Th><Th>Registered</Th><Th>Last login</Th><Th><span className="sr-only">Actions</span></Th></>}>{data.map((u) => <tr key={u.id}><Td><span className="font-medium">{u.name || "No name"}</span> {u.is_admin && <Badge tone="info">Platform admin</Badge>} {u.suspended_at && <Badge tone="bad">Suspended</Badge>}<span className="block text-xs text-muted">{u.email}{u.suspended_reason && `. Reason: ${u.suspended_reason}`}</span></Td><Td>{u.plan}</Td><Td className="num text-right">{u.businesses}</Td><Td className="whitespace-nowrap">{date(u.created_at)}</Td><Td className="whitespace-nowrap">{u.last_sign_in_at ? date(u.last_sign_in_at) : "Never"}</Td><Td className="text-right">{!u.is_admin && <Suspend id={u.id} email={u.email} suspended={Boolean(u.suspended_at)} />}</Td></tr>)}</Table><Pagination page={page} size={size} total={Number(data[0].total_count)} href={pageHref(q)} /></> : <EmptyState icon={UsersRound} title="No users found">Try another name or email address.</EmptyState>}</Card></>;
}
