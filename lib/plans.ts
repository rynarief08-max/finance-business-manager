import type { Tables } from "./supabase/database.types";
export type Plan = Tables<"subscription_plans">;
const f = (p: Plan, k: string) => Boolean((p.features as Record<string, boolean>)[k]);
const n = (v: number | null) => (v === null ? "Unlimited" : String(v));
export const comparison: { name: string; value: (p: Plan) => boolean | string }[] = [
  { name: "Transactions per month", value: (p) => n(p.max_transactions_per_month) },
  { name: "Businesses", value: (p) => n(p.max_businesses) },
  { name: "Dashboard, income, expenses, cash accounts and assets", value: () => true },
  { name: "Income statement, profit and loss, income and expense reports", value: () => true },
  { name: "Receivables and payables", value: (p) => f(p, "receivables") },
  { name: "Complete financial reports", value: (p) => f(p, "full_reports") },
  { name: "PDF and Excel downloads", value: (p) => f(p, "export") },
  { name: "Cash flow, profit trend and health indicators", value: (p) => f(p, "advanced_charts") },
  { name: "Team members with roles", value: (p) => f(p, "multi_user") },
  { name: "AI questions per month", value: (p) => (f(p, "ai") ? String(p.ai_monthly_quota) : false) },
  { name: "Advanced analytics", value: (p) => f(p, "advanced_analytics") },
  { name: "Branches", value: (p) => f(p, "branches") },
  { name: "Custom access per person", value: (p) => f(p, "access_control") },
  { name: "Consolidated report across businesses", value: (p) => f(p, "consolidated") },
  { name: "Priority support", value: (p) => f(p, "priority_support") },
];
export const highlights: Record<string, string[]> = {
  free: ["Income, expenses and transfers", "Dashboard and basic reports", "Assets and cash accounts"],
  pro: ["Everything in Free", "Receivables and payables", "Every financial report", "PDF and Excel downloads", "Cash flow and health charts"],
  business: ["Everything in Pro", "Team members with roles", "Several businesses", "AI financial assistant", "Advanced analytics"],
  enterprise: ["Everything in Business", "Branches", "Custom access per person", "Consolidated reports", "Priority support"],
};
