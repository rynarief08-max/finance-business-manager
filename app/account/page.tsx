import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { signOut } from "@/actions/auth";
import { ImageUpload } from "@/components/image-upload";
import { Button, Card, Logo, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/context";
import { publicFile } from "@/lib/env";
import { label } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import { Leave, Password, Profile } from "./forms";
export const metadata = { title: "Your account" };
export default async function Page() {
  const p = await requireUser(), client = await db();
  const { data: teams } = await client.from("business_members").select("id,role,businesses(name)").eq("user_id", p.id).neq("role", "owner");
  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-8 flex items-center justify-between"><Logo /><form action={signOut}><Button type="submit" variant="ghost" size="sm">Log out</Button></form></div>
      <Link href="/home" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="size-4" aria-hidden />Back to my business</Link>
      <main><PageHeader title="Your account" description={p.email} />
        <Card title="Profile"><div className="space-y-6"><ImageUpload kind="avatar" id={p.id} src={publicFile(p.avatar_path)} name={p.full_name || p.email} /><Profile name={p.full_name} phone={p.phone ?? ""} /></div></Card>
        <Card title="Change password" className="mt-6"><Password /></Card>
        {Boolean(teams?.length) && <Card title="Businesses you work with" className="mt-6"><ul className="divide-y text-sm">{teams!.map((t) => <li key={t.id} className="flex items-center justify-between gap-3 py-3"><span><span className="font-medium">{t.businesses?.name ?? "Business"}</span><span className="block text-xs text-muted">{label(t.role)}</span></span><Leave id={t.id} name={t.businesses?.name ?? "this business"} /></li>)}</ul></Card>}
      </main>
    </div>
  );
}
