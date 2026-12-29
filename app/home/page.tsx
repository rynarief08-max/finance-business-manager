import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { loadContext, homePath, requireUser } from "@/lib/context";
import { db } from "@/lib/supabase/server";

/** After login: the last business used, else the first one, else onboarding. */
export default async function Home() {
  await requireUser();
  const { data } = await (await db()).rpc("my_workspaces");
  const last = (await cookies()).get("last_business")?.value;
  const pick = data?.find((b) => b.id === last) ?? data?.[0];
  if (!pick) {
    const { data: admin } = await (await db()).from("platform_admins").select("user_id").maybeSingle();
    redirect(admin ? "/admin" : "/onboarding");
  }
  if (!pick.onboarding_completed && pick.role === "owner") redirect(`/onboarding?business=${pick.id}`);
  const ctx = await loadContext(pick.id);
  redirect(ctx ? homePath(ctx) : "/onboarding");
}
