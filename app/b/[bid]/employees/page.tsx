import { UsersRound } from "lucide-react";
import { redirect } from "next/navigation";
import { Badge, Card, Notice, PageHeader, Table, Td, Th, Upgrade } from "@/components/ui";
import { getContext, homePath } from "@/lib/context";
import { date, label } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import { InviteButton, MemberButtons, PendingInvite } from "./team";
export const metadata = { title: "Employees" };

const roles: [string, string][] = [
  ["Owner", "Everything, including the subscription, employees and business settings."],
  ["Admin", "Transactions, accounts, categories, customers, suppliers, debts, assets and reports."],
  ["Accountant", "Transactions, debts, assets and reports, and can export records."],
  ["Cashier", "Records income and sees only the entries they made."],
  ["Viewer", "Read-only access to the modules you choose."],
];
export default async function Page({ params }: { params: Promise<{ bid: string }> }) {
  const { bid } = await params, ctx = await getContext(bid);
  if (ctx.role !== "owner") redirect(homePath(ctx));
  const client = await db();
  const [{ data: members }, { data: invites }, { data: branches }] = await Promise.all([client.rpc("list_members", { p_business: bid }), client.from("invitations").select("id,email,role,expires_at").eq("business_id", bid).eq("status", "pending").order("created_at", { ascending: false }), client.from("branches").select("id,name").eq("business_id", bid).eq("is_active", true).order("name")]);
  const can = ctx.can("members.manage"), team = members ?? [];
  const custom = ctx.has("access_control");
  return (
    <>
      <PageHeader title="Employees" description="Who can see and change this business's records.">{can && <InviteButton bid={bid} custom={custom} />}</PageHeader>
      {!can && team.length <= 1 ? <Upgrade bid={bid} owner title="Team members are part of the Business plan">Invite employees as admin, accountant, cashier or viewer, each with their own access.</Upgrade>
        : !can && <Notice tone="warn">Your plan no longer includes team members, so employees cannot open this business. Their access returns when you upgrade.</Notice>}
      {(can || team.length > 1) && <Card flush title="Team"><div className="border-t"><Table label="Team members" head={<><Th>Name</Th><Th>Role</Th><Th>Access</Th><Th className="hidden lg:table-cell">Joined</Th><Th><span className="sr-only">Actions</span></Th></>}>
        {team.map((m) => <tr key={m.id}><Td><span className="font-medium">{m.name || m.email}</span><span className="block text-xs text-muted">{m.email}</span></Td><Td><Badge tone={m.role === "owner" ? "info" : "neutral"}>{label(m.role)}</Badge></Td>
          <Td className="text-muted">{m.modules ? m.modules.map((x) => label(x)).join(", ") : m.role === "cashier" ? "Own income entries" : "All modules for this role"}{m.branch_id && `, ${branches?.find((b) => b.id === m.branch_id)?.name ?? "one"} branch only`}</Td><Td className="hidden whitespace-nowrap lg:table-cell">{date(m.joined_at)}</Td>
          <Td className="text-right whitespace-nowrap">{m.role !== "owner" && <MemberButtons canEdit={can} custom={custom} branches={ctx.has("branches") ? branches ?? [] : []} member={{ id: m.id, name: m.name || m.email, role: m.role, modules: m.modules, branch_id: m.branch_id }} />}</Td></tr>)}
      </Table></div></Card>}
      {can && Boolean(invites?.length) && <Card flush title="Waiting for a reply" className="mt-6"><ul className="divide-y border-t">{invites!.map((i) => <PendingInvite key={i.id} id={i.id} email={i.email} role={label(i.role)} expired={new Date(i.expires_at) < new Date()} until={date(i.expires_at)} />)}</ul></Card>}
      <Card title={<span className="flex items-center gap-2"><UsersRound className="size-4 text-muted" aria-hidden />What each role can do</span>} className="mt-6"><dl className="divide-y text-sm">{roles.map(([r, d]) => <div key={r} className="grid gap-1 py-2.5 grid-cols-1 sm:grid-cols-[8rem_1fr]"><dt className="font-medium">{r}</dt><dd className="text-muted">{d}</dd></div>)}</dl></Card>
    </>
  );
}
