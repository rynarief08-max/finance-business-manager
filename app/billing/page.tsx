import { redirect } from "next/navigation";
import { requireUser } from "@/lib/context";
import { db } from "@/lib/supabase/server";

/** Notifications are not tied to one business; open this page in a business the person can use. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireUser();
  const q = new URLSearchParams(await searchParams), search = q.size ? `?${q}` : "";
  const { data } = await (await db()).rpc("my_workspaces");
  const b = data?.find((x) => x.role === "owner") ?? data?.[0];
  redirect(b ? `/b/${b.id}/subscription${search}` : "/onboarding");
}
