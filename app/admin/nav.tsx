"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/ui";
const tabs = [["", "Overview"], ["/users", "Users"], ["/businesses", "Businesses"], ["/subscriptions", "Subscriptions"], ["/plans", "Plans"], ["/payments", "Payments"], ["/tickets", "Support tickets"], ["/activity", "Activity"], ["/health", "System health"]];
export function AdminNav() {
  const path = usePathname();
  return <nav aria-label="Platform admin" className="flex gap-5 overflow-x-auto">{tabs.map(([s, n]) => { const on = path === `/admin${s}`; return <Link key={s} href={`/admin${s}`} aria-current={on ? "page" : undefined} className={cx("min-h-11 border-b-2 py-2.5 text-sm font-medium whitespace-nowrap", on ? "border-brand" : "border-transparent text-muted hover:text-ink")}>{n}</Link>; })}</nav>;
}
