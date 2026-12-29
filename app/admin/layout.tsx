import Link from "next/link";
import { signOut } from "@/actions/auth";
import { Button, LinkButton, Logo } from "@/components/ui";
import { requireAdmin } from "@/lib/admin";
import { AdminNav } from "./nav";
export const metadata = { title: { default: "Platform admin", template: "%s | Platform admin" } };
export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="min-h-dvh">
      <header className="border-b bg-white"><div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"><div className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2"><Link href="/admin" className="flex items-center gap-3"><Logo /><span className="rounded-md bg-navy px-2 py-0.5 text-xs font-medium text-white">Admin</span></Link><div className="flex items-center gap-2"><LinkButton size="sm" variant="ghost" href="/home">My businesses</LinkButton><form action={signOut}><Button type="submit" size="sm" variant="ghost">Log out</Button></form></div></div><AdminNav /></div></header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
