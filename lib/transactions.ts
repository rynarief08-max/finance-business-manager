import type { Context } from "./context";
import { paymentMethods } from "./format";
import type { Range } from "./range";

export type TxQuery = { q?: string; range?: string; from?: string; to?: string; type?: string; category?: string; method?: string; account?: string; sort?: string; dir?: string };
const uuid = /^[0-9a-f-]{36}$/i;

/** One set of filters for the table and its exports, so an export always matches the screen. */
export function filterTransactions<Q extends { eq: any; gte: any; lte: any; ilike: any; or: any; in: any }>(query: Q, ctx: Pick<Context, "bid">, q: TxQuery, range: Range | null): Q {
  let r = query.eq("business_id", ctx.bid);
  if (range) r = r.gte("transaction_date", range.from).lte("transaction_date", range.to);
  if (q.type && ["income", "expense", "transfer", "asset_purchase"].includes(q.type)) r = r.eq("type", q.type);
  if (q.category && uuid.test(q.category)) r = r.eq("category_id", q.category);
  if (q.method && (paymentMethods as readonly string[]).includes(q.method)) r = r.eq("payment_method", q.method);
  if (q.account && uuid.test(q.account)) r = r.or(`account_id.eq.${q.account},to_account_id.eq.${q.account}`);
  if (q.q) r = r.ilike("search_text", `%${q.q.toLowerCase().slice(0, 100).replace(/[\\%_]/g, "\\$&")}%`);
  return r;
}
