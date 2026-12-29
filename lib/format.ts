const cache = new Map<string, Intl.NumberFormat>();
function nf(currency: string, compact: boolean) {
  const key = currency + compact;
  if (!cache.has(key)) cache.set(key, new Intl.NumberFormat("id-ID", { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: compact ? 1 : 2, ...(compact ? { notation: "compact" as const } : {}) }));
  return cache.get(key)!;
}
/** Rp1.500.000 */
export const money = (n: number, currency = "IDR") => nf(currency, false).format(n || 0).replace(/\u00a0/g, "");
/** Rp1,5 jt */
export const moneyShort = (n: number, currency = "IDR") => nf(currency, true).format(n).replace(/\u00a0/, "");
export const number = (n: number) => new Intl.NumberFormat("id-ID").format(n);
export const percent = (n: number, digits = 1) => new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: digits }).format(n);

/** Accepts a plain date ("2026-12-29") or a timestamp, which is shown in the business timezone. */
export function date(value: string | Date | null | undefined, tz = "Asia/Jakarta", withTime = false) {
  if (!value) return "-";
  const plain = typeof value === "string" && value.length === 10;
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: plain ? "UTC" : tz, ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}) })
    .format(plain ? new Date(`${value}T00:00:00Z`) : new Date(value));
}
export const monthName = (d: string) => new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

export const labels: Record<string, string> = {
  income: "Income", expense: "Expense", transfer: "Transfer", asset_purchase: "Asset purchase", opening: "Opening balance",
  cash: "Cash", bank_transfer: "Bank transfer", qris: "QRIS", debit_card: "Debit card", credit_card: "Credit card", ewallet: "E-wallet", other: "Other", bank: "Bank account",
  unpaid: "Unpaid", partially_paid: "Partially paid", paid: "Paid", overdue: "Overdue",
  owner: "Owner", admin: "Admin", accountant: "Accountant", cashier: "Cashier", viewer: "Viewer",
  equipment: "Equipment", vehicles: "Vehicles", furniture: "Furniture", electronics: "Electronics", buildings: "Buildings",
  new: "New", good: "Good", fair: "Fair", poor: "Poor", broken: "Broken",
  pending: "Pending", failed: "Failed", expired: "Expired", refunded: "Refunded", active: "Active", replaced: "Replaced", upcoming: "Upcoming", cancelling: "Ends at period end",
  open: "Open", in_progress: "In progress", resolved: "Resolved", closed: "Closed", renewal: "Renewal", upgrade: "Upgrade",
  revenue: "Revenue", other_income: "Other income", cogs: "Cost of goods sold", operating: "Operating expense", tax: "Tax",
  general: "General", billing: "Billing", technical: "Technical", feature: "Feature request",
};
export const label = (k: string | null | undefined) => (k ? labels[k] ?? k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : "-");
export const paymentMethods = ["cash", "bank_transfer", "qris", "debit_card", "credit_card", "ewallet", "other"] as const;
export const modules = ["transactions", "accounts", "receivables", "payables", "assets", "reports"] as const;
