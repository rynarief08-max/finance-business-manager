import type { ReactNode } from "react";

export function Legal({ title, updated, children }: { title: string; updated?: string; children: ReactNode }) {
  return <article><h1 className="text-3xl font-semibold tracking-tight">{title}</h1>{updated && <p className="mt-2 text-sm text-muted">Berlaku sejak {updated}</p>}<div className="mt-6 space-y-8 leading-relaxed">{children}</div></article>;
}
export function Part({ title, children }: { title: string; children: ReactNode }) {
  return <section className="space-y-3"><h2 className="text-lg font-semibold">{title}</h2>{children}</section>;
}
export const List = ({ items }: { items: ReactNode[] }) => <ul className="list-disc space-y-1.5 pl-5 marker:text-muted">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;
export const A = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} className="font-medium break-words text-brand hover:underline">{children}</a>;
