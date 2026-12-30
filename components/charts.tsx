"use client";
import { useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { money, moneyShort } from "@/lib/format";
import { Card, cx } from "./ui";

export type Grain = "day" | "week" | "month" | "year";
export type Point = { bucket: string; [k: string]: string | number };
type Series = { key: string; name: string; color: string };
const INCOME = "#2563EB", EXPENSE = "#EF4444";

const fmt = (o: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat("id-ID", { ...o, timeZone: "UTC" }); return (s: string) => f.format(new Date(`${s}T00:00:00Z`)); };
const axis = { day: fmt({ day: "numeric", month: "short" }), week: fmt({ day: "numeric", month: "short" }), month: fmt({ month: "short", year: "2-digit" }), year: fmt({ year: "numeric" }) };
const full = { day: fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" }), week: (s: string) => `Week of ${fmt({ day: "numeric", month: "long", year: "numeric" })(s)}`, month: fmt({ month: "long", year: "numeric" }), year: fmt({ year: "numeric" }) };

function Tip({ active, payload, label, grain, currency }: { active?: boolean; payload?: { name: string; value: number; color: string; dataKey: string }[]; label?: string; grain: Grain; currency: string }) {
  if (!active || !payload?.length || !label) return null;
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-sm shadow-lg">
      <p className="mb-1 text-xs text-muted">{full[grain](label)}</p>
      {payload.map((p) => <p key={p.dataKey} className="flex items-center gap-2"><span className="h-0.5 w-3 rounded" style={{ background: p.color }} /><strong className="num font-semibold">{money(p.value, currency)}</strong><span className="text-muted">{p.name}</span></p>)}
    </div>
  );
}

export function TimeChart({ data, series, grain, currency, kind = "bar", height = 260 }: { data: Point[]; series: Series[]; grain: Grain; currency: string; kind?: "bar" | "line"; height?: number }) {
  const common = { data, margin: { top: 8, right: 8, bottom: 0, left: 0 } };
  const tick = { fontSize: 12, fill: "#55637a" };
  const inner = (
    <>
      <CartesianGrid vertical={false} stroke="#e9eef5" />
      <XAxis dataKey="bucket" tickFormatter={axis[grain]} tick={tick} tickLine={false} axisLine={{ stroke: "#cbd5e1" }} minTickGap={24} dy={4} />
      <YAxis tickFormatter={(v) => moneyShort(v, currency).replace("Rp", "")} tick={tick} tickLine={false} axisLine={false} width={56} />
      <Tooltip cursor={kind === "bar" ? { fill: "#f1f5f9" } : { stroke: "#94a3b8" }} content={(p) => <Tip {...(p as unknown as object)} active={p.active} payload={p.payload as never} label={p.label as string} grain={grain} currency={currency} />} />
    </>
  );
  return (
    <ResponsiveContainer width="100%" height={height}>
      {kind === "bar" ? (
        <BarChart {...common} barGap={2} barCategoryGap="28%">{inner}{series.map((s) => <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />)}</BarChart>
      ) : (
        <LineChart {...common}>{inner}<ReferenceLine y={0} stroke="#94a3b8" />{series.map((s) => <Line key={s.key} dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} dot={data.length < 16 ? { r: 3, fill: s.color, strokeWidth: 0 } : false} activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />)}</LineChart>
      )}
    </ResponsiveContainer>
  );
}

export function ChartCard({ title, note, data, series, grain, currency, kind, children, className }: { title: string; note?: string; data: Point[]; series: Series[]; grain: Grain; currency: string; kind?: "bar" | "line"; children?: ReactNode; className?: string }) {
  const [table, setTable] = useState(false);
  const empty = data.every((d) => series.every((s) => !d[s.key]));
  return (
    <Card className={className} title={<span>{title}{note && <span className="block text-xs font-normal text-muted">{note}</span>}</span>} action={<span className="no-print flex flex-wrap items-center gap-2">{children}<button type="button" aria-pressed={table} onClick={() => setTable(!table)} className="min-h-9 rounded-lg px-2 text-xs font-medium text-muted hover:bg-slate-100 hover:text-ink">{table ? "Chart" : "Table"}</button></span>}>
      {series.length > 1 && !table && <div className="mb-3 flex flex-wrap gap-4 text-xs text-muted">{series.map((s) => <span key={s.key} className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: s.color }} />{s.name}</span>)}</div>}
      {empty && !table ? <p className="flex h-52 items-center justify-center text-sm text-muted">No entries in this window yet.</p>
        : table ? (
          <div className="max-h-72 overflow-auto"><table className="w-full text-sm"><thead><tr className="text-left text-xs text-muted"><th className="py-2 font-medium">Period</th>{series.map((s) => <th key={s.key} className="py-2 text-right font-medium">{s.name}</th>)}</tr></thead>
            <tbody className="divide-y">{data.map((d) => <tr key={d.bucket}><td className="py-2">{full[grain](d.bucket)}</td>{series.map((s) => <td key={s.key} className="num py-2 text-right">{money(Number(d[s.key]), currency)}</td>)}</tr>)}</tbody></table></div>
        ) : <TimeChart data={data} series={series} grain={grain} currency={currency} kind={kind} />}
    </Card>
  );
}

const grains: [Grain, string][] = [["day", "Daily"], ["week", "Weekly"], ["month", "Monthly"], ["year", "Yearly"]];
export function Trends({ profit, cash, currency, basis, initial }: { profit: Record<Grain, Point[]>; cash: Record<Grain, Point[]> | null; currency: string; basis: string; initial: Grain }) {
  const [grain, setGrain] = useState<Grain>(initial);
  const note = { day: "By day", week: "By week, last 12 weeks", month: "By month, last 12 months", year: "By year, last 5 years" }[grain];
  return (
    <div className="space-y-6">
      <ChartCard title="Income and expenses" note={`${note} · ${basis}`} grain={grain} currency={currency} data={profit[grain]} series={[{ key: "income", name: "Income", color: INCOME }, { key: "expense", name: "Expenses", color: EXPENSE }]}>
        <span role="group" aria-label="Interval for all charts" className="flex rounded-lg bg-slate-100 p-0.5">{grains.map(([g, n]) => <button key={g} type="button" aria-pressed={g === grain} onClick={() => setGrain(g)} className={cx("min-h-8 rounded-md px-2.5 text-xs font-medium", g === grain ? "bg-white shadow-sm" : "text-muted hover:text-ink")}>{n}</button>)}</span>
      </ChartCard>
      {cash && (
        <div className="grid gap-6 grid-cols-1 xl:grid-cols-2">
          <ChartCard title="Cash flow" note={`${note} · transfers excluded`} grain={grain} currency={currency} data={cash[grain]} series={[{ key: "inflow", name: "Cash in", color: INCOME }, { key: "outflow", name: "Cash out", color: EXPENSE }]} />
          <ChartCard title="Profit trend" note={`${note} · ${basis}`} kind="line" grain={grain} currency={currency} data={profit[grain].map((p) => ({ bucket: p.bucket, profit: Number(p.income) - Number(p.expense) }))} series={[{ key: "profit", name: "Net profit", color: INCOME }]} />
        </div>
      )}
    </div>
  );
}
