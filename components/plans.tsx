import type { ReactNode } from "react";
import { Check, Minus } from "lucide-react";
import { money, number } from "@/lib/format";
import { comparison, highlights, type Plan } from "@/lib/plans";
import { cx } from "./ui";

export function PlanCards({ plans, current, action }: { plans: Plan[]; current?: string; action: (p: Plan) => ReactNode }) {
  return (
    <ul className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
      {plans.map((p) => (
        <li key={p.id} className={cx("card flex flex-col p-5", current === p.code && "border-brand outline-1 outline-brand")}>
          <h3 className="font-semibold">{p.name}{current === p.code && <span className="ml-2 text-xs font-medium text-brand">Your plan</span>}</h3><p className="mt-1 min-h-10 text-sm text-muted">{p.description}</p>
          <p className="num mt-4 text-2xl font-semibold tracking-tight">{money(p.price)}<span className="text-sm font-normal text-muted"> / month</span></p>
          <p className="mt-1 text-sm text-muted">{p.max_transactions_per_month ? `Up to ${number(p.max_transactions_per_month)} transactions a month` : "Unlimited transactions"}</p>
          <ul className="mt-5 mb-6 flex-1 space-y-2 text-sm">{(highlights[p.code] ?? []).map((h) => <li key={h} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-good-ink" aria-hidden />{h}</li>)}</ul>
          {action(p)}
        </li>
      ))}
    </ul>
  );
}
export function PlanTable({ plans }: { plans: Plan[] }) {
  return (
    <div className="card relative overflow-x-auto" tabIndex={0} role="region" aria-label="Plan comparison"><table className="w-full min-w-[44rem] text-sm">
      <thead><tr className="border-b bg-slate-50"><th className="px-5 py-3 text-left font-medium"><span className="sr-only">Feature</span></th>{plans.map((p) => <th key={p.id} className="px-4 py-3 text-center font-semibold">{p.name}</th>)}</tr></thead>
      <tbody className="divide-y">{comparison.map((c) => <tr key={c.name}><th scope="row" className="px-5 py-3 text-left font-normal">{c.name}</th>{plans.map((p) => { const v = c.value(p); return <td key={p.id} className="num px-4 py-3 text-center">{v === true ? <><Check className="mx-auto size-4 text-good-ink" aria-hidden /><span className="sr-only">Included</span></> : v === false ? <><Minus className="mx-auto size-4 text-slate-300" aria-hidden /><span className="sr-only">Not included</span></> : v}</td>; })}</tr>)}</tbody>
    </table></div>
  );
}
