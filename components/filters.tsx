"use client";
import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { presets } from "@/lib/range";
import { useFilters } from "./client";
import { Button, cx } from "./ui";

export function RangePicker({ value, from, to, allowAll }: { value: string; from: string; to: string; allowAll?: boolean }) {
  const { set, pending } = useFilters();
  const [custom, setCustom] = useState(value === "custom");
  const [dates, setDates] = useState({ from, to });
  useEffect(() => { setCustom(value === "custom"); setDates({ from, to }); }, [value, from, to]);
  return (
    <div className={cx("flex flex-wrap items-center gap-2", pending && "opacity-60")}>
      <select aria-label="Period" className="field w-auto" value={custom ? "custom" : value} onChange={(e) => {
        if (e.target.value === "custom") return setCustom(true);
        setCustom(false); set({ range: e.target.value, from: undefined, to: undefined });
      }}>
        {allowAll && <option value="">All dates</option>}
        {Object.entries(presets).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      {custom && (
        <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (dates.from && dates.to) set({ range: "custom", ...dates }); }}>
          <input aria-label="From" type="date" required className="field w-auto" value={dates.from} onChange={(e) => setDates({ ...dates, from: e.target.value })} />
          <span className="text-sm text-muted">to</span>
          <input aria-label="To" type="date" required className="field w-auto" value={dates.to} onChange={(e) => setDates({ ...dates, to: e.target.value })} />
          <Button type="submit" variant="secondary">Apply</Button>
        </form>
      )}
    </div>
  );
}

export function FilterSelect({ name, label, options, all = "All" }: { name: string; label: string; options: { value: string; label: string }[]; all?: string | null }) {
  const { params, set } = useFilters();
  return (
    <select aria-label={label} className="field w-auto max-w-52" value={params.get(name) ?? ""} onChange={(e) => set({ [name]: e.target.value || undefined })}>
      {all !== null && <option value="">{all}</option>}
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function SearchBox({ placeholder }: { placeholder: string }) {
  const { params, set } = useFilters();
  const current = params.get("q") ?? "";
  const [v, setV] = useState(current);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => setV(current), [current]);
  return (
    <span className="relative block w-full sm:w-64">
      <Search className="pointer-events-none absolute top-3 left-3 size-4 text-slate-400" aria-hidden />
      <input type="search" aria-label={placeholder} placeholder={placeholder} className="field pl-9" value={v}
        onChange={(e) => { const x = e.target.value; setV(x); clearTimeout(timer.current); timer.current = setTimeout(() => set({ q: x.trim() || undefined }), 350); }} />
    </span>
  );
}
export function ClearFilters({ keys }: { keys: string[] }) {
  const { params, clear } = useFilters();
  return keys.some((k) => params.get(k)) ? <Button variant="ghost" onClick={clear}>Clear filters</Button> : null;
}
