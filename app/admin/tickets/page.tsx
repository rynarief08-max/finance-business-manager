import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { ViewDrawer } from "@/components/client";
import { FilterSelect } from "@/components/filters";
import { Conversation } from "@/components/ticket";
import { Badge, Card, EmptyState, PageHeader, Pagination, Status, Table, Td, Th } from "@/components/ui";
import { pageHref, paging, requireAdmin } from "@/lib/admin";
import { date, label } from "@/lib/format";
import { TicketStatus } from "../controls";
export const metadata = { title: "Support tickets" };
export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; page?: string; view?: string }> }) {
  const q = await searchParams, { client } = await requireAdmin(), { page, size, ...range } = paging(q.page);
  const { data, error } = await client.rpc("admin_tickets", { p_status: q.status ?? "", ...range }); if (error) throw error;
  const open = data.find((t) => t.id === q.view);
  const { data: messages } = open ? await client.from("support_ticket_messages").select("id,from_staff,body,created_at").eq("ticket_id", open.id).order("created_at") : { data: null };
  const link = (id: string) => `?${new URLSearchParams({ ...(q.status && { status: q.status }), page: String(page), view: id })}`;
  return <><PageHeader title="Support tickets"><FilterSelect name="status" label="Status" options={["open", "in_progress", "resolved", "closed"].map((v) => ({ value: v, label: label(v) }))} /></PageHeader><Card flush>{data.length ? <><Table label="Support tickets" head={<><Th>Subject</Th><Th>From</Th><Th>Topic</Th><Th>Updated</Th><Th>Status</Th></>}>{data.map((t) => <tr key={t.id}><Td><Link scroll={false} href={link(t.id)} className="font-medium text-brand hover:underline">{t.subject}</Link> {t.is_priority && <Badge tone="warn">Priority</Badge>}</Td><Td>{t.email}</Td><Td>{label(t.category)}</Td><Td className="whitespace-nowrap">{date(t.updated_at, undefined, true)}</Td><Td><Status value={t.status} /></Td></tr>)}</Table><Pagination page={page} size={size} total={Number(data[0].total_count)} href={pageHref(q)} /></> : <EmptyState icon={LifeBuoy} title="No tickets here" />}</Card>
    {open && <ViewDrawer title={open.subject}><p className="mb-3 text-sm text-muted">{open.email}</p><div className="mb-5"><TicketStatus key={open.status} id={open.id} status={open.status} /></div><Conversation staff id={open.id} messages={messages ?? []} /></ViewDrawer>}</>;
}
