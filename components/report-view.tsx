import type { Report } from "@/lib/reports/build";
import { money, number, percent } from "@/lib/format";
import { TimeChart } from "./charts";
import { cx } from "./ui";

export function ReportView({ report: r, business, currency, logo, printed }: { report: Report; business: { name: string; address: string | null; phone: string | null; email: string | null; tax_id: string | null }; currency: string; logo: string | null; printed: string }) {
  return (
    <article className="card p-5 sm:p-8 print:p-0">
      <header className="flex flex-wrap items-start justify-between gap-6 border-b pb-6">
        <div className="flex items-start gap-4">{logo && <img src={logo} alt="" className="size-14 rounded-lg object-contain" />}<div className="text-sm"><p className="text-base font-semibold">{business.name}</p>{[business.address, [business.phone, business.email].filter(Boolean).join(" · "), business.tax_id && `NPWP ${business.tax_id}`].filter(Boolean).map((l) => <p key={l} className="text-muted">{l}</p>)}</div></div>
        <div className="text-sm sm:text-right"><h2 className="text-lg font-semibold">{r.title}</h2><p className="text-muted">{r.period}</p>{r.basis && <p className="mt-1 font-medium">{r.basis}</p>}</div>
      </header>
      {r.chart && r.chart.data.some((d) => r.chart!.series.some((s) => d[s.key])) && <div className="mt-6 print:break-inside-avoid"><div className="mb-3 flex gap-4 text-xs text-muted">{r.chart.series.map((s) => <span key={s.key} className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: s.color }} />{s.name}</span>)}</div><TimeChart data={r.chart.data} series={r.chart.series} grain={r.chart.grain} currency={currency} height={220} /></div>}
      {r.sections.map((s, i) => (
        <section key={i} className="mt-8">{s.title && <h3 className="mb-2 font-semibold">{s.title}</h3>}
          {s.rows.length ? (
            <div className="relative -mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0" tabIndex={0} role="region" aria-label={s.title ?? r.title}><table className="w-full text-sm">
              <thead><tr className="border-b border-slate-300">{s.columns.map((c, j) => <th key={j} scope="col" className={cx("py-2 text-xs font-medium text-muted", j ? "pl-4" : "", c.type === "text" ? "text-left" : "text-right")}>{c.name}</th>)}</tr></thead>
              <tbody>{s.rows.map((row, k) => <tr key={k} className={cx("print:break-inside-avoid", row.kind === "total" ? "border-y border-slate-300 bg-slate-50 font-semibold" : row.kind === "sub" ? "border-b font-medium" : row.kind === "head" ? "" : "border-b border-line")}>
                {row.cells.map((c, j) => { const t = s.columns[j].type; return <td key={j} className={cx("py-2", row.kind === "head" && "pt-5 font-semibold", j ? "pl-4" : "", t !== "text" && "num text-right whitespace-nowrap", typeof c === "number" && c < 0 && t === "money" && "text-bad-ink")}>{c === null ? "" : typeof c === "string" ? c : t === "money" ? money(c, currency) : t === "percent" ? percent(c) : number(c)}</td>; })}</tr>)}</tbody>
            </table></div>
          ) : <p className="text-sm text-muted">{s.empty}</p>}
        </section>
      ))}
      <footer className="mt-8 space-y-1 border-t pt-4 text-xs text-muted">{r.notes.map((n) => <p key={n}>{n}</p>)}<p>Created {printed}</p></footer>
    </article>
  );
}
