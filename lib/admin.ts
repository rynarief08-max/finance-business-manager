import "server-only";
import { notFound } from "next/navigation";
import { requireUser } from "./context";
import { db } from "./supabase/server";
/** The platform_admins table is separate from business roles, and every admin function checks it again in the database. */
export async function requireAdmin() {
  const user = await requireUser(), client = await db();
  const { data } = await client.from("platform_admins").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!data) notFound();
  return { user, client };
}
export const paging = (p?: string, size = 25) => { const page = Math.max(1, Number(p) || 1); return { page, size, p_limit: size, p_offset: (page - 1) * size }; };
export const pageHref = (q: Record<string, string | undefined>) => (n: number) => `?${new URLSearchParams({ ...Object.fromEntries(Object.entries(q).filter(([k, v]) => v && k !== "view")) as Record<string, string>, page: String(n) })}`;
