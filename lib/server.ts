import "server-only";
import { headers } from "next/headers";
import { serviceDb } from "./supabase/server";

export type Result<T = unknown> = { ok: true; data: T; message?: string } | { ok: false; error: string; upgrade?: boolean; fields?: Record<string, string> };

export async function logError(scope: string, error: unknown) {
  const e = error as { message?: string; stack?: string; details?: string };
  console.error(`[${scope}]`, error);
  try {
    await serviceDb()?.from("error_logs").insert({ scope, message: String(e?.message ?? error).slice(0, 500), detail: (e?.stack ?? e?.details ?? "").slice(0, 4000) });
  } catch {}
}

/** Messages raised on purpose by the database (P0001) are safe to show. Anything else is logged and hidden. */
export async function fail(scope: string, error: { code?: string; message: string; hint?: string | null }): Promise<{ ok: false; error: string; upgrade?: boolean }> {
  if (error.code === "P0001") return { ok: false, error: error.message, upgrade: error.hint === "plan" };
  if (error.code === "23505") return { ok: false, error: "That name is already in use." };
  if (error.code === "42501") return { ok: false, error: "You do not have permission to do this." };
  await logError(scope, error);
  return { ok: false, error: "Something went wrong on our side. Nothing was saved. Please try again." };
}

export async function clientIp() {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
}

/** True when the caller is within the limit. */
export async function withinLimit(key: string, max: number, seconds: number) {
  const { data, error } = (await serviceDb()?.rpc("rate_limit", { p_key: key, p_max: max, p_seconds: seconds })) ?? { data: true, error: null };
  if (error) await logError("rate-limit", error);
  return data !== false;
}
