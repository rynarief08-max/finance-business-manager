import { money, percent } from "@/lib/format";

/** Ranked bars in one hue: length shows size, text gives the exact share. */
export function ShareBars({ rows, currency, max = 7 }: { rows: { name: string; amount: number }[]; currency: string; max?: number }) {
  const total = rows.reduce((s, r) => s + r.amount, 0);
  if (!total) return <p className="flex h-40 items-center justify-center text-sm text-muted">Nothing recorded in this period.</p>;
  const top = rows.length > max ? [...rows.slice(0, max - 1), { name: `${rows.length - max + 1} more`, amount: rows.slice(max - 1).reduce((s, r) => s + r.amount, 0) }] : rows;
  const peak = Math.max(...top.map((r) => r.amount));
  return (
    <ul className="space-y-3.5 text-sm">
      {top.map((r) => (
        <li key={r.name}>
          <div className="flex justify-between gap-3"><span className="truncate">{r.name}</span><span className="num shrink-0 text-muted">{money(r.amount, currency)} <strong className="ml-1 inline-block w-12 text-right font-semibold text-ink">{percent(r.amount / total)}</strong></span></div>
          <div className="mt-1.5 h-1.5 rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.max(1, (r.amount / peak) * 100)}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}
