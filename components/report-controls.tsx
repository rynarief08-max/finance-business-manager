"use client";
import { Printer } from "lucide-react";
import { useFilters } from "./client";
import { Button } from "./ui";
export const PrintButton = () => <Button variant="secondary" onClick={() => window.print()}><Printer className="size-4" aria-hidden />Print</Button>;
export function MonthPicker({ value }: { value: string }) { const { set } = useFilters(); return <input aria-label="Month" type="month" className="field w-auto" value={value} onChange={(e) => e.target.value && set({ month: e.target.value })} />; }
export function YearPicker({ value }: { value: string }) { const { set } = useFilters(); const y = new Date().getFullYear(); return <select aria-label="Year" className="field w-auto" value={value} onChange={(e) => set({ year: e.target.value })}>{Array.from({ length: 8 }, (_, i) => String(y + 1 - i)).filter((x) => Number(x) <= y || x === value).map((x) => <option key={x}>{x}</option>)}</select>; }
export function BasisPicker({ value }: { value: string }) { const { set } = useFilters(); return <select aria-label="Accounting basis" className="field w-auto" value={value} onChange={(e) => set({ basis: e.target.value })}><option value="cash">Cash basis</option><option value="accrual">Accrual basis</option></select>; }
