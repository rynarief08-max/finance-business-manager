import type { Database } from "../supabase/database.types";
export type Basis = Database["public"]["Enums"]["accounting_basis"];
export type Summary = {
  income: number; expense: number; prev_income: number; prev_expense: number; prev_from: string; prev_to: string; cash_balance: number; receivables: number; receivables_overdue: number;
  payables: number; payables_overdue: number; asset_value: number; avg_monthly_expense_3m: number; today: string;
};
export type CashFlow = { opening: number; new_account_balances: number; operating: { type: "income" | "expense"; name: string; amount: number }[]; asset_purchases: number; closing: number };
