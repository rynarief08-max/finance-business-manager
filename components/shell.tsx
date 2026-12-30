"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowDownLeft, ArrowUpRight, Banknote, Bell, Bot, Building2, ChartColumn, Check, ChevronsUpDown, CreditCard, FileInput, FileOutput, LayoutDashboard, LifeBuoy, LogOut, Menu, Package, PanelLeft, Plus, Settings, Shield, UserRound, UsersRound, WalletCards, type LucideIcon } from "lucide-react";
import { signOut } from "@/actions/auth";
import { markRead } from "@/actions/business";
import type { Permission, Role } from "@/lib/context";
import { date, label } from "@/lib/format";
import { useAction } from "./client";
import { Logo, cx } from "./ui";

type Item = [slug: string, name: string, icon: LucideIcon, need?: Permission[]];
const items: Item[] = [
  ["dashboard", "Dashboard", LayoutDashboard, ["reports.read"]],
  ["transactions", "Transactions", ArrowUpRight, ["tx.read", "tx.read_own"]],
  ["income", "Income", ArrowDownLeft, ["tx.read", "tx.read_own"]],
  ["expenses", "Expenses", Banknote, ["tx.read"]],
  ["accounts", "Cash Accounts", WalletCards, ["accounts.read"]],
  ["receivables", "Receivables", FileInput, ["receivables.read"]],
  ["payables", "Payables", FileOutput, ["payables.read"]],
  ["assets", "Assets", Package, ["assets.read"]],
  ["reports", "Financial Reports", ChartColumn, ["reports.read"]],
  ["ai", "AI Assistant", Bot, ["ai.use"]],
  ["employees", "Employees", UsersRound, ["members.manage"]],
  ["settings", "Business Settings", Settings, ["settings.manage", "categories.write"]],
  ["subscription", "Full version", CreditCard, ["billing.manage"]],
  ["help", "Help Center", LifeBuoy],
];

export type Workspace = { id: string; name: string; role: string; is_demo: boolean };
export type Note = { id: string; title: string; body: string; link: string | null; read_at: string | null; created_at: string };

function Popup({ label: l, trigger, children, className, buttonClass }: { label: string; trigger: ReactNode; children: ReactNode; className?: string; buttonClass?: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); box.current?.querySelector("button")?.focus(); } };
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button type="button" aria-label={l} aria-expanded={open} onClick={() => setOpen(!open)} className={buttonClass}>{trigger}</button>
      {open && <div className={cx("absolute z-40 mt-2 overflow-hidden rounded-xl border border-line bg-white text-ink shadow-xl", className)}>{children}</div>}
    </div>
  );
}
const menuItem = "flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm hover:bg-slate-50";

export function Shell({ bid, business, role, permissions, workspaces, notes, unread, user, isAdmin, banner, children }: {
  bid: string; business: { name: string; is_demo: boolean }; role: Role; permissions: Permission[]; workspaces: Workspace[]; notes: Note[]; unread: number; user: { name: string; avatar: string | null }; isAdmin: boolean; banner?: ReactNode; children: ReactNode;
}) {
  const path = usePathname();
  const [mini, setMini] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  useEffect(() => { setMini(localStorage.getItem("sidebar") === "mini"); }, []);
  useEffect(() => { document.cookie = `last_business=${bid}; path=/; max-age=31536000; samesite=lax`; }, [bid]);
  useEffect(() => { drawer.current?.close(); }, [path]);
  // Employees and AI stay visible to people whose role allows them, so the page can explain how to get them.
  const visible = items.filter(([slug, , , need]) => !need || need.some((p) => permissions.includes(p)) || (slug === "employees" && role === "owner") || (slug === "ai" && ["owner", "admin", "accountant"].includes(role) && permissions.includes("reports.read")));

  const nav = (small: boolean) => (
    <nav aria-label="Main" className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
      {visible.map(([slug, name, Icon]) => {
        const on = path.startsWith(`/b/${bid}/${slug}`);
        return (
          <Link key={slug} href={`/b/${bid}/${slug}`} title={small ? name : undefined} aria-current={on ? "page" : undefined}
            className={cx("flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors", small && "justify-center", on ? "bg-white/12 font-medium text-white" : "text-slate-300 hover:bg-white/6 hover:text-white")}>
            <Icon className="size-[18px] shrink-0" strokeWidth={1.8} aria-hidden />{small ? <span className="sr-only">{name}</span> : name}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2">Skip to content</a>
      <aside className={cx("no-print sticky top-0 hidden h-dvh shrink-0 flex-col bg-navy transition-[width] duration-200 lg:flex", mini ? "w-[4.5rem]" : "w-64")}>
        <div className={cx("flex h-16 items-center px-5", mini && "justify-center overflow-hidden px-0 [&_span>span]:hidden")}><Logo light /></div>
        {nav(mini)}
        <button type="button" onClick={() => { localStorage.setItem("sidebar", mini ? "full" : "mini"); setMini(!mini); }} className={cx("flex min-h-12 items-center gap-3 border-t border-white/10 px-6 text-sm text-slate-300 hover:text-white", mini && "justify-center px-0")}>
          <PanelLeft className="size-[18px]" strokeWidth={1.8} aria-hidden /><span className={mini ? "sr-only" : ""}>{mini ? "Expand menu" : "Collapse menu"}</span>
        </button>
      </aside>
      <dialog ref={drawer} aria-label="Menu" onClick={(e) => { if (e.target === drawer.current) drawer.current?.close(); }} className="m-0 h-dvh max-h-none w-72 bg-navy p-0 lg:hidden">
        <div className="flex h-full flex-col"><div className="flex h-16 shrink-0 items-center px-5"><Logo light /></div>{nav(false)}</div>
      </dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-white px-4 sm:px-6">
          <button type="button" aria-label="Open menu" onClick={() => drawer.current?.showModal()} className="-ml-2 rounded-lg p-2.5 text-muted hover:bg-slate-100 lg:hidden"><Menu className="size-5" /></button>
          <Popup label="Switch business" className="left-0 w-72" buttonClass="flex min-h-10 min-w-0 items-center gap-2.5 rounded-lg px-2 text-sm font-medium hover:bg-slate-100"
            trigger={<><Building2 className="size-4 shrink-0 text-muted" aria-hidden /><span className="max-w-[36vw] truncate sm:max-w-60">{business.name}</span>{business.is_demo && <span className="hidden rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800 sm:inline">Demo</span>}<ChevronsUpDown className="size-3.5 shrink-0 text-muted" aria-hidden /></>}>
            <div className="max-h-80 overflow-y-auto py-1.5">
              {workspaces.map((w) => (
                <Link key={w.id} href={w.id === bid ? path : `/b/${w.id}`} className={menuItem}><span className="min-w-0 flex-1"><span className="block truncate font-medium">{w.name}</span><span className="text-xs text-muted">{label(w.role)}{w.is_demo && " · Sample data"}</span></span>{w.id === bid && <Check className="size-4 text-brand" aria-label="Current" />}</Link>
              ))}
            </div>
            <Link href="/onboarding?new=1" className={cx(menuItem, "border-t")}><Plus className="size-4" aria-hidden />Add a business</Link>
          </Popup>
          <div className="flex-1" />
          <Notifications bid={bid} notes={notes} unread={unread} />
          <Popup label="Your account" className="right-0 w-60" buttonClass="rounded-full"
            trigger={user.avatar ? <img src={user.avatar} alt="" className="size-9 rounded-full object-cover" /> : <span className="flex size-9 items-center justify-center rounded-full bg-slate-200 text-sm font-semibold text-navy">{(user.name || "?").slice(0, 1).toUpperCase()}</span>}>
            <div className="border-b px-4 py-3 text-sm"><span className="block truncate font-medium">{user.name}</span><span className="text-xs text-muted">{label(role)}</span></div>
            <Link href="/account" className={menuItem}><UserRound className="size-4 text-muted" aria-hidden />Profile and password</Link>
            {isAdmin && <Link href="/admin" className={menuItem}><Shield className="size-4 text-muted" aria-hidden />Platform admin</Link>}
            <form action={signOut}><button className={cx(menuItem, "border-t")}><LogOut className="size-4 text-muted" aria-hidden />Log out</button></form>
          </Popup>
        </header>
        {banner}
        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

function Notifications({ bid, notes, unread }: { bid: string; notes: Note[]; unread: number }) {
  const { run, pending } = useAction<null>();
  return (
    <Popup label={unread ? `Notifications, ${unread} unread` : "Notifications"} className="right-0 w-80 max-sm:fixed max-sm:inset-x-4 max-sm:top-14 max-sm:w-auto" buttonClass="relative rounded-lg p-2.5 text-muted hover:bg-slate-100 hover:text-ink"
      trigger={<><Bell className="size-5" strokeWidth={1.8} />{unread > 0 && <span className="absolute top-1 right-1 flex min-w-4 items-center justify-center rounded-full bg-bad-ink px-1 text-[10px] leading-4 font-semibold text-white">{unread > 99 ? "99+" : unread}</span>}</>}>
      <div className="flex items-center justify-between border-b px-4 py-3 text-sm"><span className="font-semibold">Notifications</span>{unread > 0 && <button type="button" disabled={pending} className="text-brand hover:underline" onClick={() => run(() => markRead("all"))}>Mark all as read</button>}</div>
      <NoteList notes={notes} />
      <Link href={`/b/${bid}/notifications`} className="block border-t px-4 py-2.5 text-center text-sm font-medium text-brand hover:bg-slate-50">See all</Link>
    </Popup>
  );
}
export function NoteList({ notes, full }: { notes: Note[]; full?: boolean }) {
  const { run } = useAction<null>();
  if (!notes.length) return <p className="px-4 py-10 text-center text-sm text-muted">You have no notifications.</p>;
  return (
    <ul className={cx("divide-y", !full && "max-h-96 overflow-y-auto")}>
      {notes.map((n) => {
        const inner = <><span className={cx("mt-1.5 size-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-brand")} aria-hidden /><span className="min-w-0 flex-1"><span className={cx("block text-sm", !n.read_at && "font-medium")}>{n.title}{!n.read_at && <span className="sr-only"> (unread)</span>}</span><span className="block text-sm text-muted">{n.body}</span><span className="mt-0.5 block text-xs text-muted">{date(n.created_at, undefined, true)}</span></span></>;
        const cls = "flex w-full gap-3 px-4 py-3 text-left hover:bg-slate-50";
        const read = () => { if (!n.read_at) run(() => markRead([n.id])); };
        return <li key={n.id}>{n.link ? <Link href={n.link} className={cls} onClick={read}>{inner}</Link> : <button type="button" className={cls} onClick={read}>{inner}</button>}</li>;
      })}
    </ul>
  );
}
