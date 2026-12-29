import { redirect } from "next/navigation";
import { supabaseReady } from "@/lib/env";
import { Logo } from "@/components/ui";
export const metadata = { title: "Setup needed" };
export default function Page() {
  if (supabaseReady) redirect("/");
  return (
    <main className="mx-auto max-w-lg px-4 py-20"><Logo />
      <h1 className="mt-8 text-2xl font-semibold">Connect Supabase to continue</h1>
      <p className="mt-3 text-muted">Accounts and data need a database. Set these environment variables, apply the migrations in <code>supabase/migrations</code>, then restart or redeploy.</p>
      <ul className="card mt-6 space-y-2 p-5 font-mono text-sm"><li>NEXT_PUBLIC_SUPABASE_URL</li><li>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</li><li>SUPABASE_SECRET_KEY</li></ul>
      <p className="mt-4 text-sm text-muted">The README has the full steps.</p>
    </main>
  );
}
