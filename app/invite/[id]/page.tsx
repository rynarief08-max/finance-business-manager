import { acceptInvitation } from "@/actions/business";
import { signOut } from "@/actions/auth";
import { Button, LinkButton, Logo } from "@/components/ui";
import { requireUser } from "@/lib/context";
import { label } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import { Accept } from "./accept";
export const metadata = { title: "Invitation" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const profile = await requireUser(), { id } = await params;
  const { data } = /^[0-9a-f-]{36}$/i.test(id) ? await (await db()).rpc("get_invitation", { p_id: id }) : { data: null };
  const i = data as { business: string; role: string; status: string; business_id: string } | null;
  return (
    <main className="flex min-h-dvh flex-col items-center px-4 py-10 sm:justify-center"><div className="mb-8"><Logo /></div>
      <div className="card w-full max-w-md p-6 sm:p-8">
        {!i ? <><h1 className="text-xl font-semibold">This invitation is not for this account</h1><p className="mt-2 text-sm text-muted">You are logged in as {profile.email}. Log in with the email address that was invited, or ask the owner to send a new invitation.</p><form action={signOut} className="mt-6"><Button type="submit" variant="secondary">Log in with another account</Button></form></>
          : i.status === "pending" ? <><h1 className="text-xl font-semibold">Join {i.business}</h1><p className="mt-2 mb-6 text-sm text-muted">You are invited as {label(i.role)}. You will use this account: {profile.email}.</p><Accept action={acceptInvitation.bind(null, id)} /></>
          : i.status === "accepted" ? <><h1 className="text-xl font-semibold">You already joined {i.business}</h1><LinkButton className="mt-6" href={`/b/${i.business_id}`}>Open {i.business}</LinkButton></>
          : <><h1 className="text-xl font-semibold">This invitation has {i.status === "expired" ? "expired" : "been cancelled"}</h1><p className="mt-2 text-sm text-muted">Ask the owner of {i.business} for a new one.</p><LinkButton variant="secondary" className="mt-6" href="/home">Go to my business</LinkButton></>}
      </div>
    </main>
  );
}
