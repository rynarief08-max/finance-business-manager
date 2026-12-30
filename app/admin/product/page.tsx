import { Badge, Card, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/admin";
import { PlanForm } from "../controls";
export const metadata = { title: "Product" };
export default async function Page() {
  const { client } = await requireAdmin();
  const { data, error } = await client.from("subscription_plans").select("*").in("code", ["full", "free"]).order("code", { ascending: false }); if (error) throw error;
  return <><PageHeader title="Product" description="The full version is paid once. Limits change straight away, also for people who already bought it; a new price applies to new invoices." /><div className="grid gap-6 grid-cols-1 lg:grid-cols-2">{data.map((p) => <Card key={p.id} title={<span className="flex items-center gap-2">{p.code === "free" ? "Before buying" : p.name}{!p.is_active && <Badge>Not for sale</Badge>}</span>}><PlanForm plan={p} /></Card>)}</div></>;
}
