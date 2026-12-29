export const presets = { today: "Today", yesterday: "Yesterday", week: "This week", month: "This month", last_month: "Last month", year: "This year", custom: "Custom range" } as const;
export type Preset = keyof typeof presets;
export type Range = { from: string; to: string; preset: Preset };

const day = 86400000;
export const parse = (s: string) => new Date(`${s}T00:00:00Z`);
export const iso = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (s: string, n: number) => iso(new Date(parse(s).getTime() + n * day));
export const monthStart = (s: string, offset = 0) => { const d = parse(s); return iso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + offset, 1))); };
export const monthEnd = (s: string, offset = 0) => addDays(monthStart(s, offset + 1), -1);
export const daysBetween = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / day) + 1;
const valid = (s?: string): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(parse(s).getTime()) && s >= "2000-01-01" && s <= "2100-01-01";

/** `today` is the business's own date, so "this month" is right in every timezone. */
export function resolveRange(q: { range?: string; from?: string; to?: string }, today: string, fallback: Preset = "month"): Range {
  const preset = (q.range && q.range in presets ? q.range : valid(q.from) && valid(q.to) ? "custom" : fallback) as Preset;
  switch (preset) {
    case "today": return { preset, from: today, to: today };
    case "yesterday": return { preset, from: addDays(today, -1), to: addDays(today, -1) };
    case "week": return { preset, from: addDays(today, -((parse(today).getUTCDay() + 6) % 7)), to: today };
    case "last_month": return { preset, from: monthStart(today, -1), to: monthEnd(today, -1) };
    case "year": return { preset, from: `${today.slice(0, 4)}-01-01`, to: today };
    case "custom": if (valid(q.from) && valid(q.to) && daysBetween(q.from, q.to) <= 3700) return q.from <= q.to ? { preset, from: q.from, to: q.to } : { preset, from: q.to, to: q.from };
  }
  return { preset: "month", from: monthStart(today), to: today };
}
