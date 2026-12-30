import { redirect } from "next/navigation";
import { legalReady } from "@/lib/company";
import { getUser } from "@/lib/supabase/server";
import { safeNext } from "@/lib/next-path";
import { RegisterForm } from "../forms";
export const metadata = { title: "Create an account" };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next, "");
  if (await getUser()) redirect(next || "/home");
  return <RegisterForm next={next} legal={legalReady} />;
}
