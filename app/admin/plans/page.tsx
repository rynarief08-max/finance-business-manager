import { Badge, Card, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/admin";
import { PlanForm } from "../controls";
export const metadata = { title: "Plans" };
export default async function Page() {
  const { client } = await requireAdmin();
  const { data, error } = await client.from("subscription_plans").select("*").order("sort_order"); if (error) throw error;
  return <><PageHeader title="Plans" description="Changes apply to limits straight away and to prices on new invoices. Periods already paid keep their price." /><div className="grid gap-6 grid-cols-1 lg:grid-cols-2">{data.map((p) => <Card key={p.id} title={<span className="flex items-center gap-2">{p.name}{!p.is_active && <Badge>Not for sale</Badge>}</span>}><PlanForm plan={p} /></Card>)}</div></>;
}
