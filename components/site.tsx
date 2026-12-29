import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import { supabaseReady } from "@/lib/env";
import { LinkButton, Logo } from "./ui";
export async function SiteHeader() {
  const user = supabaseReady ? await getUser() : null;
  return <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-5 sm:px-6"><Link href="/" className="rounded-lg"><Logo /></Link><nav aria-label="Main" className="flex items-center gap-1 sm:gap-2"><LinkButton variant="ghost" href="/pricing" className="max-sm:hidden">Pricing</LinkButton>{user ? <LinkButton href="/home">Open app</LinkButton> : <><LinkButton variant="ghost" href="/login">Log in</LinkButton><LinkButton href="/register" className="max-sm:hidden">Create account</LinkButton></>}</nav></header>;
}
export const SiteFooter = () => <footer className="mt-20 border-t"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-muted sm:px-6"><Logo /><span className="flex gap-5"><Link className="hover:text-ink" href="/pricing">Pricing</Link><Link className="hover:text-ink" href="/login">Log in</Link></span></div></footer>;
