"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { createBusiness, createDemo, finishOnboarding } from "@/actions/business";
import { saveAccount, saveCategory, saveTransaction, setCategoriesActive } from "@/actions/books";
import { BusinessFields } from "@/components/business-fields";
import { Field, FormError, MoneyInput, SubmitButton, formData, useAction } from "@/components/client";
import { Button, cx } from "@/components/ui";
import type { Result } from "@/lib/server";

const steps = ["Business", "Accounts", "Categories", "Opening balances", "First entry"];
type Account = { id: string; name: string; type: string; institution: string | null; opening_balance: number };
type Category = { id: string; name: string; kind: "income" | "expense"; is_active: boolean };
type Props = { step: number; bid: string | null; currency: string; today: string; accounts: Account[]; categories: Category[]; hasDemo: boolean };

export function Wizard(p: Props) {
  return (
    <>
      <ol className="mt-8 flex gap-1.5" aria-label="Setup steps">
        {steps.map((s, i) => <li key={s} aria-current={i + 1 === p.step ? "step" : undefined} className="flex-1"><span className={cx("block h-1 rounded-full", i + 1 <= p.step ? "bg-brand" : "bg-slate-200")} /><span className={cx("mt-2 block text-xs max-sm:sr-only", i + 1 === p.step ? "font-medium text-ink" : "text-muted")}>{s}</span></li>)}
      </ol>
      <div className="card mt-6 p-5 sm:p-7">
        {p.step === 1 && <BusinessStep hasDemo={p.hasDemo} />}
        {p.step === 2 && <AccountsStep {...p} />}
        {p.step === 3 && <CategoriesStep {...p} />}
        {p.step === 4 && <OpeningStep {...p} />}
        {p.step === 5 && <FirstStep {...p} />}
      </div>
    </>
  );
}
const Head = ({ title, children }: { title: string; children: React.ReactNode }) => <div className="mb-6"><h1 className="text-xl font-semibold">{title}</h1><p className="mt-1 text-sm text-muted">{children}</p></div>;
function useStep(bid: string | null) { const router = useRouter(); return (n: number) => router.push(`/onboarding?business=${bid}&step=${n}`); }

function BusinessStep({ hasDemo }: { hasDemo: boolean }) {
  const router = useRouter();
  const { pending, error, run } = useAction<string>((id) => router.push(`/onboarding?business=${id}&step=2`));
  const demo = useAction<string>();
  return (
    <>
      <form onSubmit={(e) => { e.preventDefault(); const d = formData(e.currentTarget); run(() => createBusiness(d)); }}>
        <Head title="Tell us about your business">These details appear on your reports. You can change them later.</Head>
        <BusinessFields errors={error?.fields} />
        <div className="mt-6 space-y-4">{!error?.fields && <FormError error={error} />}<SubmitButton pending={pending} className="w-full sm:w-auto">Create business</SubmitButton></div>
      </form>
      {!hasDemo && (
        <div className="mt-7 border-t pt-5 text-sm"><p className="text-muted">Want to look around first? Open a demo workspace with sample data. It stays separate from your real books.</p>
          <div className="mt-3 space-y-3"><FormError error={demo.error} /><Button variant="secondary" disabled={demo.pending} onClick={() => demo.run(createDemo)}>{demo.pending ? "Preparing the demo…" : "Explore the demo"}</Button></div></div>
      )}
    </>
  );
}

const suggestions = [["Cash", "cash"], ["Bank account", "bank"], ["E-wallet", "ewallet"]] as const;
function AccountsStep({ bid, accounts, today }: Props) {
  const go = useStep(bid);
  const n = useRef(1);
  const [rows, setRows] = useState(accounts.length ? [] : [{ k: 0, name: "Cash", type: "cash" }]);
  const { pending, error, run } = useAction<null>(() => go(3));
  const save = async (): Promise<Result<null>> => {
    for (const r of rows.filter((r) => r.name.trim())) {
      const res = await saveAccount(bid!, null, { name: r.name, type: r.type, opening_date: today });
      if (!res.ok) return res;
      setRows((x) => x.filter((y) => y.k !== r.k));
    }
    return { ok: true, data: null };
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); run(save); }}>
      <Head title="Where does your business keep its money?">Add your cash drawer, bank accounts and e-wallets. Balances come in a later step.</Head>
      <ul className="space-y-3">
        {accounts.map((a) => <li key={a.id} className="rounded-lg bg-slate-50 px-3 py-2.5 text-sm font-medium">{a.name}</li>)}
        {rows.map((r) => (
          <li key={r.k} className="flex gap-2">
            <input aria-label="Account name" className="field" required maxLength={80} value={r.name} placeholder="For example BCA business" onChange={(e) => setRows(rows.map((x) => (x.k === r.k ? { ...x, name: e.target.value } : x)))} />
            <select aria-label="Account type" className="field w-36 shrink-0" value={r.type} onChange={(e) => setRows(rows.map((x) => (x.k === r.k ? { ...x, type: e.target.value } : x)))}><option value="cash">Cash</option><option value="bank">Bank</option><option value="ewallet">E-wallet</option><option value="other">Other</option></select>
            <Button variant="ghost" aria-label={`Remove ${r.name || "account"}`} className="px-2.5" onClick={() => setRows(rows.filter((x) => x.k !== r.k))}><Trash2 className="size-4" /></Button>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">{suggestions.map(([name, type]) => <Button key={type} size="sm" variant="secondary" onClick={() => setRows([...rows, { k: n.current++, name: rows.some((r) => r.name === name) || accounts.some((a) => a.name === name) ? "" : name, type }])}><Plus className="size-4" aria-hidden />{name}</Button>)}</div>
      <div className="mt-6 space-y-4"><FormError error={error} /><SubmitButton pending={pending} disabled={!accounts.length && !rows.length}>Continue</SubmitButton></div>
    </form>
  );
}

function CategoriesStep({ bid, categories }: Props) {
  const go = useStep(bid);
  const [off, setOff] = useState(new Set(categories.filter((c) => !c.is_active).map((c) => c.id)));
  const { pending, error, run } = useAction<null>(() => go(4));
  const add = useAction<string>();
  const [draft, setDraft] = useState({ income: "", expense: "" });
  const group = (kind: "income" | "expense", title: string) => (
    <fieldset><legend className="mb-2 text-sm font-semibold">{title}</legend>
      <div className="flex flex-wrap gap-2">
        {categories.filter((c) => c.kind === kind).map((c) => (
          <label key={c.id} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm has-checked:border-brand has-checked:bg-brand-soft has-focus-visible:outline-2 has-focus-visible:outline-brand">
            <input type="checkbox" className="size-4 accent-brand" checked={!off.has(c.id)} onChange={() => { const s = new Set(off); s.has(c.id) ? s.delete(c.id) : s.add(c.id); setOff(s); }} />{c.name}
          </label>
        ))}
      </div>
      <div className="mt-3 flex max-w-sm gap-2"><input aria-label={`New ${kind} category`} className="field" maxLength={60} placeholder="Add your own" value={draft[kind]} onChange={(e) => setDraft({ ...draft, [kind]: e.target.value })} />
        <Button variant="secondary" disabled={!draft[kind].trim() || add.pending} onClick={() => add.run(async () => { const r = await saveCategory(bid!, null, { kind, name: draft[kind], statement_group: kind === "income" ? "revenue" : "operating" }); if (r.ok) setDraft({ ...draft, [kind]: "" }); return r; })}>Add</Button></div>
    </fieldset>
  );
  const active = (k: string) => categories.some((c) => c.kind === k && !off.has(c.id));
  return (
    <div className="space-y-6">
      <Head title="Choose your categories">Untick the ones you will not use. They can be switched back on in settings.</Head>
      {group("income", "Income")}{group("expense", "Expenses")}
      <FormError error={error ?? add.error} />
      {(!active("income") || !active("expense")) && <p className="text-sm text-bad-ink">Keep at least one income and one expense category.</p>}
      <Button disabled={pending || !active("income") || !active("expense")} onClick={() => run(() => setCategoriesActive(bid!, categories.filter((c) => !off.has(c.id)).map((c) => c.id), [...off]))}>Continue</Button>
    </div>
  );
}

function OpeningStep({ bid, accounts, currency, today }: Props) {
  const go = useStep(bid);
  const { pending, error, run } = useAction<null>(() => go(5));
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault(); const d = formData(e.currentTarget);
      run(async () => {
        for (const a of accounts) { const r = await saveAccount(bid!, a.id, { name: a.name, type: a.type, institution: a.institution ?? "", opening_balance: d[a.id], opening_date: d.opening_date }); if (!r.ok) return r; }
        return { ok: true, data: null };
      });
    }}>
      <Head title="How much is in each account?">This is your starting point. It is not counted as income. Leave an account empty if it starts at zero.</Head>
      <Field label="Balances as of" hint="You can record transactions from this date onwards."><input type="date" name="opening_date" className="field sm:w-52" required max={today} defaultValue={today.slice(0, 8) + "01"} /></Field>
      {accounts.map((a) => <Field key={a.id} label={a.name}><MoneyInput name={a.id} currency={currency} allowNegative defaultValue={a.opening_balance || ""} placeholder="0" /></Field>)}
      <FormError error={error} /><SubmitButton pending={pending}>Continue</SubmitButton>
    </form>
  );
}

function FirstStep({ bid, accounts, categories, currency, today }: Props) {
  const router = useRouter();
  const [type, setType] = useState<"income" | "expense">("income");
  const key = useRef(crypto.randomUUID());
  const { pending, error, run } = useAction<null>(() => router.push(`/b/${bid}/dashboard`));
  return (
    <form key={type} className="space-y-4" onSubmit={(e) => {
      e.preventDefault(); const d = formData(e.currentTarget);
      run(async () => { const r = await saveTransaction(bid!, null, { ...d, type, payment_method: "cash" }, key.current); return r.ok ? finishOnboarding(bid!) : r; });
    }}>
      <Head title="Record your first transaction">Something you earned or spent recently is perfect.</Head>
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 text-sm font-medium" role="group" aria-label="Type">
        {(["income", "expense"] as const).map((t) => <button key={t} type="button" aria-pressed={type === t} onClick={() => setType(t)} className={cx("min-h-9 rounded-md", type === t ? "bg-white shadow-sm" : "text-muted")}>{t === "income" ? "Income" : "Expense"}</button>)}
      </div>
      <Field label="Amount" error={error?.fields?.amount}><MoneyInput name="amount" currency={currency} required placeholder="0" /></Field>
      <Field label="Description" error={error?.fields?.description}><input className="field" name="description" required maxLength={300} placeholder={type === "income" ? "Sold 3 shirts" : "Shop electricity"} /></Field>
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
        <Field label="Category"><select className="field" name="category_id" defaultValue={categories.find((c) => c.is_active && c.name === (type === "income" ? "Product Sales" : "Operational Costs"))?.id}>{categories.filter((c) => c.kind === type && c.is_active).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Account"><select className="field" name="account_id">{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
        <Field label="Date"><input className="field" name="transaction_date" type="date" required max={today} defaultValue={today} /></Field>
      </div>
      {!error?.fields && <FormError error={error} />}
      <div className="flex flex-wrap gap-2 pt-2"><SubmitButton pending={pending}>Save and open dashboard</SubmitButton><Button variant="ghost" disabled={pending} onClick={() => run(() => finishOnboarding(bid!))}>Skip for now</Button></div>
    </form>
  );
}
