"use client";
import { Field } from "./client";

const categories = ["Retail store", "Online shop", "Restaurant or cafe", "Services", "Freelance or creative", "Manufacturing", "Agriculture", "Construction", "Health and beauty", "Education", "Transportation", "Other"];
const types = ["Sole proprietorship", "UMKM", "CV", "PT", "PT Perorangan", "Firma", "Cooperative", "Foundation", "Other"];
export const currencies = { IDR: "Indonesian Rupiah (IDR)", USD: "US Dollar (USD)", SGD: "Singapore Dollar (SGD)", MYR: "Malaysian Ringgit (MYR)", EUR: "Euro (EUR)", AUD: "Australian Dollar (AUD)" };

type Values = { name?: string; category?: string; business_type?: string; address?: string | null; phone?: string | null; currency?: string; timezone?: string };
export function BusinessFields({ v = {}, errors, currencyLocked }: { v?: Values; errors?: Record<string, string>; currencyLocked?: boolean }) {
  const withCurrent = (list: string[], cur?: string) => (cur && !list.includes(cur) ? [cur, ...list] : list);
  return (
    <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
      <Field label="Business name" error={errors?.name} className="sm:col-span-2"><input className="field" name="name" required maxLength={120} defaultValue={v.name} autoComplete="organization" /></Field>
      <Field label="Business category" error={errors?.category}><select className="field" name="category" required defaultValue={v.category ?? ""}><option value="" disabled>Choose one</option>{withCurrent(categories, v.category).map((c) => <option key={c}>{c}</option>)}</select></Field>
      <Field label="Business type" error={errors?.business_type}><select className="field" name="business_type" required defaultValue={v.business_type ?? ""}><option value="" disabled>Choose one</option>{withCurrent(types, v.business_type).map((c) => <option key={c}>{c}</option>)}</select></Field>
      <Field label="Address" optional error={errors?.address} className="sm:col-span-2"><textarea className="field" name="address" rows={2} maxLength={500} defaultValue={v.address ?? ""} autoComplete="street-address" /></Field>
      <Field label="Phone number" optional error={errors?.phone}><input className="field" name="phone" type="tel" maxLength={30} defaultValue={v.phone ?? ""} placeholder="0812 3456 7890" autoComplete="tel" /></Field>
      <Field label="Currency" hint={currencyLocked ? "Locked, because records already exist in this currency." : undefined}>
        <select className="field" name={currencyLocked ? undefined : "currency"} disabled={currencyLocked} defaultValue={v.currency ?? "IDR"}>{Object.entries(currencies).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
        {currencyLocked && <input type="hidden" name="currency" value={v.currency} />}
      </Field>
      <Field label="Time zone" hint="Decides when a day, month and due date begin."><select className="field" name="timezone" defaultValue={v.timezone ?? "Asia/Jakarta"}><option value="Asia/Jakarta">WIB (Jakarta)</option><option value="Asia/Makassar">WITA (Makassar)</option><option value="Asia/Jayapura">WIT (Jayapura)</option></select></Field>
    </div>
  );
}
