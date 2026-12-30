import { number } from "./format";
import type { Tables } from "./supabase/database.types";
/** 'full' is the one product, paid once. 'free' describes what an account can do before it buys. */
export type Plan = Tables<"subscription_plans">;

export const included = (full: Plan): [string, string][] => [
  ["Unlimited transactions", "Income, expenses and transfers, with no monthly limit"],
  ["All your businesses", "One payment covers every business you own"],
  ["Receivables and payables", "Partial payments, due dates and reminders"],
  ["Every financial report", "Cash flow, debts, assets, analytics and a consolidated report"],
  ["PDF and Excel downloads", "For any report or list of transactions"],
  ["Cash flow and health charts", "Profit trend and financial health indicators"],
  ["Team members with roles", "With custom access for each person"],
  ["Branches", "Tag and compare your locations"],
  ...(full.ai_monthly_quota > 0 ? [["AI financial assistant", `Up to ${number(full.ai_monthly_quota)} questions a month`] as [string, string]] : []),
  ["Priority support", "Your tickets are answered first"],
];
export function freeLimits(free: Plan) {
  const tx = free.max_transactions_per_month, biz = free.max_businesses;
  return `A free account keeps ${biz === null ? "all your businesses" : biz === 1 ? "one business" : `${biz} businesses`} with ${tx === null ? "unlimited" : `up to ${number(tx)}`} transactions a month, the dashboard, cash accounts, assets and basic reports.`;
}
