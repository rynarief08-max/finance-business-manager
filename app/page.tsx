import Image from "next/image";
import { SiteFooter, SiteHeader } from "@/components/site";
import { LinkButton } from "@/components/ui";
import shot from "./dashboard.png";

const parts: [string, string][] = [
  ["Income and expenses", "Record sales and costs with receipts, categories and payment methods. Search, filter and export them later."],
  ["Cash, bank and e-wallets", "Each account keeps its own running balance. Transfers between them never inflate your income."],
  ["Receivables and payables", "See who owes you and what you owe, take partial payments, and get reminders before due dates."],
  ["Reports you can hand over", "Income statement, cash flow, debts and assets, on a cash or accrual basis, as PDF or Excel."],
  ["Employees with limits", "A cashier records sales, an accountant sees the books, and only the owner controls everything."],
  ["Questions about your numbers", "Ask why expenses rose or how this month compares. The assistant answers from your own records."],
];
export default function Page() {
  return (
    <><SiteHeader />
      <main>
        <section className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 sm:pt-16"><h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">Know where your business money goes</h1><p className="mt-5 max-w-xl text-lg text-muted">Income, expenses, debts and reports in one place, for Indonesian shops, restaurants, freelancers and growing companies.</p><div className="mt-7 flex flex-wrap gap-3"><LinkButton href="/register">Create free account</LinkButton><LinkButton variant="secondary" href="/pricing">See pricing</LinkButton></div>
          <Image src={shot} alt="Dashboard of the sample coffee shop, with income, expenses, profit and cash balance" priority className="mt-12 w-full rounded-xl border shadow-lg" sizes="(min-width: 1152px) 1104px, 100vw" /><p className="mt-3 text-sm text-muted">The demo workspace with sample data. You can open the same one after you register.</p></section>
        <section className="mx-auto mt-20 max-w-6xl px-4 sm:px-6"><h2 className="text-2xl font-semibold tracking-tight">What you can do with it</h2><dl className="mt-8 grid gap-x-12 gap-y-8 grid-cols-1 sm:grid-cols-2">{parts.map(([t, d]) => <div key={t} className="border-t pt-4"><dt className="font-semibold">{t}</dt><dd className="mt-1.5 text-muted">{d}</dd></div>)}</dl></section>
        <section className="mx-auto mt-20 max-w-6xl px-4 sm:px-6"><div className="rounded-2xl bg-navy px-6 py-10 text-white sm:px-10"><h2 className="text-2xl font-semibold tracking-tight">Start with 50 transactions a month, free</h2><p className="mt-2 max-w-lg text-slate-300">Try the demo workspace first, or go straight to your own books.</p><LinkButton variant="secondary" className="mt-6" href="/register">Create free account</LinkButton></div></section>
      </main><SiteFooter /></>
  );
}
