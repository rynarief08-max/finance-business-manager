import { redirect } from "next/navigation";
import { signOut } from "@/actions/auth";
import { Button, Logo } from "@/components/ui";
import { db, getUser } from "@/lib/supabase/server";
export const metadata = { title: "Account suspended" };
export default async function Page() {
  const user = await getUser();
  if (!user) redirect("/login");
  const { data } = await (await db()).from("profiles").select("suspended_at,suspended_reason").eq("id", user.id).maybeSingle();
  if (!data?.suspended_at) redirect("/home");
  return (
    <main className="mx-auto max-w-lg px-4 py-20"><Logo />
      <h1 className="mt-8 text-2xl font-semibold">This account is suspended</h1>
      <p className="mt-3 text-muted">{data.suspended_reason || "Contact support to restore access."} Your records are kept.</p>
      <form action={signOut} className="mt-6"><Button type="submit" variant="secondary">Log out</Button></form>
    </main>
  );
}
