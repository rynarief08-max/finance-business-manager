import Link from "next/link";
import { ChartCard } from "@/components/charts";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/admin";
import { money, number } from "@/lib/format";
type Overview = { users: number; suspended: number; businesses: number; buyers: number; revenue_total: number; revenue_month: number; open_tickets: number; revenue_series: { month: string; amount: number }[] };
export default async function Page() {
  const { client } = await requireAdmin();
  const { data, error } = await client.rpc("admin_overview");
  if (error) throw error;
  const o = data as unknown as Overview;
  const cards: [string, string, string, string?][] = [["Registered users", number(o.users), "/admin/users", o.suspended ? `${o.suspended} suspended` : undefined], ["Businesses", number(o.businesses), "/admin/businesses"], ["Bought the full version", number(o.buyers), "/admin/purchases?state=active"], ["Revenue this month", money(o.revenue_month), "/admin/payments?status=paid"], ["Revenue in total", money(o.revenue_total), "/admin/payments?status=paid"], ["Open tickets", number(o.open_tickets), "/admin/tickets"]];
  return (
    <><PageHeader title="Overview" />
      <dl className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">{cards.map(([n, v, h, s]) => <Link key={n} href={h} className="card p-5 transition-colors hover:border-slate-300"><dt className="text-sm text-muted">{n}</dt><dd className="num mt-1.5 text-xl font-semibold tracking-tight">{v}</dd>{s && <dd className="mt-1 text-xs text-muted">{s}</dd>}</Link>)}</dl>
      <div className="mt-6"><ChartCard title="Revenue" note="Paid invoices by month, last 12 months" grain="month" currency="IDR" data={o.revenue_series.map((r) => ({ bucket: r.month, amount: r.amount }))} series={[{ key: "amount", name: "Revenue", color: "#2563EB" }]} /></div></>
  );
}
