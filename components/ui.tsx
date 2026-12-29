import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Lock } from "lucide-react";
import { label } from "@/lib/format";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

const variants = {
  primary: "bg-navy text-white hover:bg-navy-soft",
  secondary: "border border-slate-300 bg-white text-ink hover:bg-slate-50",
  ghost: "text-muted hover:bg-slate-100 hover:text-ink",
  danger: "bg-bad-ink text-white hover:bg-red-800",
};
export const button = (variant: keyof typeof variants = "primary", size: "md" | "sm" = "md") =>
  cx("inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition-colors disabled:opacity-55 disabled:cursor-not-allowed",
    size === "md" ? "min-h-10 px-4 text-sm" : "min-h-9 px-3 text-sm", variants[variant]);

export function Button({ variant, size, className, ...p }: ComponentProps<"button"> & { variant?: keyof typeof variants; size?: "md" | "sm" }) {
  return <button type="button" {...p} className={cx(button(variant, size), className)} />;
}
export function LinkButton({ variant, size, className, ...p }: ComponentProps<typeof Link> & { variant?: keyof typeof variants; size?: "md" | "sm" }) {
  return <Link {...p} className={cx(button(variant, size), className)} />;
}

export function PageHeader({ title, description, children }: { title: string; description?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {children && <div className="no-print flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export function Card({ title, action, children, className, flush }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; flush?: boolean }) {
  return (
    <section className={cx("card min-w-0", className)}>
      {title && <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 pb-3"><h2 className="font-semibold">{title}</h2>{action}</div>}
      <div className={flush ? "" : title ? "px-5 pb-5" : "p-5"}>{children}</div>
    </section>
  );
}

export function EmptyState({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <Icon className="size-7 text-slate-400" strokeWidth={1.6} aria-hidden />
      <h3 className="mt-3 font-semibold">{title}</h3>
      {children && <p className="mt-1 max-w-sm text-sm text-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

const tones = {
  good: "bg-emerald-50 text-good-ink", bad: "bg-red-50 text-bad-ink", warn: "bg-amber-50 text-amber-800", info: "bg-brand-soft text-blue-700", neutral: "bg-slate-100 text-slate-700",
};
const statusTone: Record<string, keyof typeof tones> = {
  paid: "good", active: "good", resolved: "good", accepted: "good", income: "good", overdue: "bad", failed: "bad", suspended: "bad", expense: "neutral", partially_paid: "info", in_progress: "info", open: "warn", unpaid: "warn",
  pending: "warn", cancelling: "warn", upcoming: "info", transfer: "info", asset_purchase: "warn",
};
export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: keyof typeof tones }) {
  return <span className={cx("inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap", tones[tone])}>{children}</span>;
}
export const Status = ({ value }: { value: string }) => <Badge tone={statusTone[value] ?? "neutral"}>{label(value)}</Badge>;

export function Notice({ tone = "info", children, action }: { tone?: "info" | "warn" | "bad"; children: ReactNode; action?: ReactNode }) {
  return (
    <div role={tone === "bad" ? "alert" : undefined} className={cx("mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm", tones[tone])}>
      <div className="min-w-0 max-w-prose">{children}</div>{action}
    </div>
  );
}

/** Shown in place of a feature the plan does not include. */
export function Upgrade({ bid, owner, title, children }: { bid: string; owner: boolean; title: string; children: ReactNode }) {
  return (
    <div className="card"><EmptyState icon={Lock} title={title} action={owner ? <LinkButton href={`/b/${bid}/subscription`}>Compare plans</LinkButton> : undefined}>
      {children}{!owner && " Ask the business owner to upgrade."}
    </EmptyState></div>
  );
}

export const Th = ({ className, ...p }: ComponentProps<"th">) => <th scope="col" {...p} className={cx("px-3 first:pl-5 last:pr-5 sm:px-5 py-2.5 text-left text-xs font-medium text-muted whitespace-nowrap", className)} />;
export const Td = ({ className, ...p }: ComponentProps<"td">) => <td {...p} className={cx("px-3 first:pl-5 last:pr-5 sm:px-5 py-3 align-middle", className)} />;
export function Table({ head, children, label: l }: { head: ReactNode; children: ReactNode; label: string }) {
  return (
    <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label={l}>
      <table className="w-full text-sm"><thead className="border-b bg-slate-50/70"><tr>{head}</tr></thead><tbody className="divide-y divide-line">{children}</tbody></table>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) { return <div className={cx("animate-pulse rounded-lg bg-slate-200/70", className)} />; }

export function Pagination({ page, size, total, href }: { page: number; size: number; total: number; href: (page: number) => string }) {
  if (total <= size) return total ? <p className="px-5 py-3 text-sm text-muted">{total} {total === 1 ? "record" : "records"}</p> : null;
  const last = Math.ceil(total / size);
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3 text-sm text-muted">
      <span className="num">{(page - 1) * size + 1}–{Math.min(page * size, total)} of {total}</span>
      <span className="flex gap-2">
        {page > 1 ? <LinkButton scroll={false} variant="secondary" size="sm" href={href(page - 1)}>Previous</LinkButton> : <Button variant="secondary" size="sm" disabled>Previous</Button>}
        {page < last ? <LinkButton scroll={false} variant="secondary" size="sm" href={href(page + 1)}>Next</LinkButton> : <Button variant="secondary" size="sm" disabled>Next</Button>}
      </span>
    </nav>
  );
}

export function Detail({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-line text-sm">
      {rows.map(([k, v]) => <div key={k} className="grid grid-cols-[8.5rem_1fr] gap-4 py-2.5"><dt className="text-muted">{k}</dt><dd className="min-w-0 break-words">{v || "-"}</dd></div>)}
    </dl>
  );
}

export const Logo = ({ light }: { light?: boolean }) => (
  <span className={cx("inline-flex items-center gap-2.5 font-semibold tracking-tight", light ? "text-white" : "text-navy")}>
    <svg viewBox="0 0 32 32" className="size-7 shrink-0" aria-hidden><rect width="32" height="32" rx="8" fill={light ? "#fff" : "#14213D"} /><path d="M9 23V9h13M9 16h9" fill="none" stroke={light ? "#14213D" : "#fff"} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /><circle cx="21.5" cy="21.5" r="2.6" fill="#2563EB" /></svg>
    <span className="leading-tight">Finance Business Manager</span>
  </span>
);
export const buttonDisabled = "inline-flex min-h-10 items-center justify-center rounded-lg bg-slate-100 px-4 text-sm font-medium text-muted";
