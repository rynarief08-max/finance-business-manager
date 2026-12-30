"use client";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, useTransition, type ComponentProps, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, CircleAlert, Loader2, X } from "lucide-react";
import type { Result } from "@/lib/server";
import { Button, cx } from "./ui";

// ---------------------------------------------------------------- toasts
type Toast = { id: number; tone: "good" | "bad"; text: string };
const ToastContext = createContext<(text: string, tone?: Toast["tone"]) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function Toaster({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const push = useCallback((text: string, tone: Toast["tone"] = "good") => {
    const id = Date.now() + Math.random();
    setList((l) => [...l.slice(-2), { id, tone, text }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), tone === "bad" ? 7000 : 4000);
  }, []);
  // A popover sits in the top layer, so toasts stay visible above open dialogs.
  useEffect(() => { const el = box.current; if (!el?.showPopover) return; if (el.matches(":popover-open")) el.hidePopover(); if (list.length) el.showPopover(); }, [list]);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div ref={box} popover="manual" role="status" aria-live="polite" className="no-print fixed inset-auto right-4 bottom-4 left-4 m-0 bg-transparent p-0 sm:left-auto sm:w-96">
        {list.map((t) => (
          <div key={t.id} className="mt-2 flex items-start gap-3 rounded-xl bg-navy px-4 py-3 text-sm text-white shadow-lg">
            {t.tone === "good" ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" aria-hidden /> : <CircleAlert className="mt-0.5 size-4 shrink-0 text-red-300" aria-hidden />}
            <span className="flex-1">{t.text}</span>
            <button type="button" aria-label="Dismiss" className="-m-1 p-1 text-white/70 hover:text-white" onClick={() => setList((l) => l.filter((x) => x.id !== t.id))}><X className="size-4" /></button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// ---------------------------------------------------------------- dialogs
export function Dialog({ open, onClose, title, children, drawer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; drawer?: boolean; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
    document.documentElement.style.overflow = open ? "hidden" : "";
    return () => { document.documentElement.style.overflow = ""; };
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }} onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}
      className={cx("bg-white p-0 text-ink shadow-2xl", drawer ? "drawer m-0 ml-auto h-dvh max-h-none w-full max-w-md" : cx("m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] rounded-2xl", wide ? "max-w-2xl" : "max-w-lg"))}>
      {open && (
        <div className="flex max-h-[inherit] flex-col">
          <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b bg-white px-5 py-3.5">
            <h2 id={id} className="font-semibold">{title}</h2>
            <button type="button" aria-label="Close" onClick={onClose} className="-mr-2 rounded-lg p-2 text-muted hover:bg-slate-100 hover:text-ink"><X className="size-4" /></button>
          </div>
          <div className="p-5">{children}</div>
        </div>
      )}
    </dialog>
  );
}

/** A drawer driven by ?view=, so details can be linked to and closed with the back button. */
export function ViewDrawer({ title, children }: { title: string; children: ReactNode }) {
  const close = useCloseView();
  return <Dialog open drawer title={title} onClose={close}>{children}</Dialog>;
}
export function useCloseView() {
  const router = useRouter(), path = usePathname(), params = useSearchParams();
  return useCallback(() => { const q = new URLSearchParams(params); q.delete("view"); q.delete("ticket"); router.replace(q.size ? `${path}?${q}` : path, { scroll: false }); }, [router, path, params]);
}

// ---------------------------------------------------------------- forms
export function Field({ label, hint, error, children, className, optional }: { label: string; hint?: ReactNode; error?: string; children: ReactNode; className?: string; optional?: boolean }) {
  return (
    <label className={cx("block min-w-0", className)}>
      <span className="mb-1.5 block text-sm font-medium">{label}{optional && <span className="font-normal text-muted"> (optional)</span>}</span>
      {children}
      {error ? <span role="alert" className="mt-1.5 block text-sm text-bad-ink">{error}</span> : hint && <span className="mt-1.5 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

/** Shows 1.500.000 while typing and submits 1500000. */
export function MoneyInput({ name, defaultValue, currency = "IDR", allowNegative, onValue, ...rest }: Omit<ComponentProps<"input">, "defaultValue" | "onChange"> & { name: string; defaultValue?: number | string | null; currency?: string; allowNegative?: boolean; onValue?: (n: number) => void }) {
  const show = (raw: string) => {
    const neg = allowNegative && raw.startsWith("-") ? "-" : "";
    const [i, d] = raw.replace(/[^\d.]/g, "").split(".");
    return neg + i.replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+$)/g, ".") + (d !== undefined ? "," + d.slice(0, 2) : "");
  };
  const [raw, setRaw] = useState(defaultValue === undefined || defaultValue === null ? "" : String(defaultValue));
  return (
    <span className="relative block">
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted">{currency === "IDR" ? "Rp" : currency}</span>
      <input {...rest} type="text" inputMode={allowNegative ? "text" : "decimal"} autoComplete="off" value={show(raw)}
        onChange={(e) => { const t = e.target.value, v = (t.split(",").length > 2 ? t.replace(/,/g, "") : t).replace(/\./g, "").replace(",", ".").replace(allowNegative ? /[^\d.-]/g : /[^\d.]/g, "").replace(/(\.\d\d)\d+$/, "$1").slice(0, 16); setRaw(v); onValue?.(Number(v) || 0); }}
        className={cx("field num", currency === "IDR" ? "pl-10" : "pl-13")} />
      <input type="hidden" name={name} value={raw} />
    </span>
  );
}

export function SubmitButton({ pending, children, ...p }: ComponentProps<typeof Button> & { pending: boolean }) {
  return <Button {...p} type="submit" disabled={pending || p.disabled}>{pending && <Loader2 className="size-4 animate-spin" aria-hidden />}{children}</Button>;
}

/** Runs a server action: one toast, one refresh, and one idempotency key per form so a retry cannot post twice. */
export function useAction<T>(onDone?: (data: T) => void | Promise<void>) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<{ error: string; upgrade?: boolean; fields?: Record<string, string> } | null>(null);
  const toast = useToast();
  const router = useRouter();
  const run = (fn: () => Promise<Result<T>>, inline = true) => start(async () => {
    setError(null);
    let r: Result<T>;
    try { r = await fn(); } catch (e) {
      // Next.js implements redirect() by throwing; let it through.
      if (typeof e === "object" && e && "digest" in e && String(e.digest).startsWith("NEXT_")) throw e;
      r = { ok: false, error: "Could not reach the server. Check your connection and try again." };
    }
    if (!r) return;
    if (!r.ok) { setError(r); if (!inline) toast(r.error, "bad"); return; }
    if (r.message) toast(r.message);
    await onDone?.(r.data);
    router.refresh();
  });
  return { pending, error, run };
}
export function FormError({ error, bid }: { error: { error: string; upgrade?: boolean } | null; bid?: string }) {
  if (!error) return null;
  return <div role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-bad-ink">{error.error}{error.upgrade && bid && <> <Link className="font-medium underline" href={`/b/${bid}/subscription`}>See the full version</Link></>}</div>;
}
export const formData = (form: HTMLFormElement) => Object.fromEntries([...new FormData(form)].filter(([, v]) => typeof v === "string")) as Record<string, string>;

/** Asks before anything that cannot be undone from the same screen. */
export function ConfirmButton({ children, title, body, confirm, action, onDone, variant = "secondary", danger = true, size = "sm" }: {
  children: ReactNode; title: string; body: ReactNode; confirm: string; action: () => Promise<Result<unknown>>; onDone?: () => void; variant?: "secondary" | "ghost" | "danger"; danger?: boolean; size?: "sm" | "md";
}) {
  const [open, setOpen] = useState(false);
  const { pending, error, run } = useAction<unknown>(() => { setOpen(false); onDone?.(); });
  return (
    <>
      <Button variant={variant} size={size} onClick={() => setOpen(true)}>{children}</Button>
      <Dialog open={open} onClose={() => !pending && setOpen(false)} title={title}>
        <div className="space-y-5 text-left whitespace-normal">
          <div className="text-sm text-muted">{body}</div>
          <FormError error={error} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>Keep it</Button>
            <Button variant={danger ? "danger" : "primary"} disabled={pending} onClick={() => run(action)}>{pending && <Loader2 className="size-4 animate-spin" aria-hidden />}{confirm}</Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}

/** Reads and writes URL filters; changing one goes back to page 1. */
export function useFilters() {
  const router = useRouter(), path = usePathname(), params = useSearchParams();
  const [pending, start] = useTransition();
  const set = (next: Record<string, string | undefined>) => {
    const q = new URLSearchParams(params);
    q.delete("page"); q.delete("view");
    for (const [k, v] of Object.entries(next)) v ? q.set(k, v) : q.delete(k);
    start(() => router.replace(q.size ? `${path}?${q}` : path, { scroll: false }));
  };
  return { params, set, pending, clear: () => start(() => router.replace(path, { scroll: false })) };
}
