import { NoteList } from "@/components/shell";
import { Card, PageHeader, Pagination } from "@/components/ui";
import { FilterSelect } from "@/components/filters";
import { getContext } from "@/lib/context";
import { db } from "@/lib/supabase/server";
import { ReadAll } from "./read-all";
export const metadata = { title: "Notifications" };
export default async function Page({ params, searchParams }: { params: Promise<{ bid: string }>; searchParams: Promise<{ page?: string; show?: string }> }) {
  const { bid } = await params, { page: pg, show } = await searchParams;
  await getContext(bid);
  const page = Math.max(1, Number(pg) || 1), size = 25;
  let q = (await db()).from("notifications").select("id,title,body,link,read_at,created_at", { count: "exact" });
  if (show === "unread") q = q.is("read_at", null);
  const { data, count } = await q.order("created_at", { ascending: false }).range((page - 1) * size, page * size - 1);
  return <><PageHeader title="Notifications" description="Due dates, new entries, team and billing messages from all your businesses."><FilterSelect name="show" label="Show" all="All" options={[{ value: "unread", label: "Unread" }]} /><ReadAll /></PageHeader><Card flush><NoteList full notes={data ?? []} /><Pagination page={page} size={size} total={count ?? 0} href={(n) => `?page=${n}${show ? `&show=${show}` : ""}`} /></Card></>;
}
