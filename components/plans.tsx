import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { money } from "@/lib/format";
import { included, type Plan } from "@/lib/plans";

export function FullVersion({ plan, action }: { plan: Plan; action: ReactNode }) {
  return (
    <section className="card grid grid-cols-1 lg:grid-cols-[20rem_1fr]">
      <div className="border-b p-6 lg:border-r lg:border-b-0">
        <h2 className="font-semibold">{plan.name}</h2><p className="mt-1 text-sm text-muted">{plan.description}</p>
        {plan.is_active ? <><p className="num mt-5 text-3xl font-semibold tracking-tight">{money(plan.price)}</p><p className="mt-1 text-sm text-muted">Paid once. No monthly fee.</p></> : <p className="mt-5 text-lg font-semibold">The price will be announced soon</p>}
        <div className="mt-6">{action}</div>
      </div>
      <ul className="grid content-start gap-x-8 gap-y-4 p-6 text-sm grid-cols-1 sm:grid-cols-2">{included(plan).map(([name, about]) => <li key={name} className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-good-ink" aria-hidden /><span><span className="font-medium">{name}</span><span className="block text-muted">{about}</span></span></li>)}</ul>
    </section>
  );
}
