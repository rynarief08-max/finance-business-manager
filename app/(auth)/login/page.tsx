import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { safeNext } from "@/lib/next-path";
import { LoginForm } from "../forms";
export const metadata = { title: "Log in" };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const q = await searchParams;
  const next = safeNext(q.next, "");
  if (await getUser()) redirect(next || "/home");
  return <LoginForm next={next} linkError={q.error === "link"} />;
}
