"use client";
import { useState } from "react";
import { Copy, UserPlus } from "lucide-react";
import { inviteMember, removeMember, revokeInvitation, updateMember } from "@/actions/business";
import { ConfirmButton, Dialog, Field, FormError, SubmitButton, useAction, useToast } from "@/components/client";
import { Button } from "@/components/ui";
import { label, modules } from "@/lib/format";

const roles = ["admin", "accountant", "cashier", "viewer"];
function Access({ role, setRole, picked, setPicked, custom }: { role: string; setRole: (r: string) => void; picked: string[]; setPicked: (m: string[]) => void; custom: boolean }) {
  const show = role === "viewer" || (custom && role !== "cashier");
  return (
    <>
      <Field label="Role"><select className="field" value={role} onChange={(e) => setRole(e.target.value)}>{roles.map((r) => <option key={r} value={r}>{label(r)}</option>)}</select></Field>
      {show && <fieldset><legend className="mb-2 text-sm font-medium">Modules they can open</legend><div className="grid grid-cols-2 gap-2">{modules.map((m) => <label key={m} className="flex min-h-10 items-center gap-2.5 rounded-lg border px-3 text-sm"><input type="checkbox" className="size-4 accent-brand" checked={picked.includes(m)} onChange={(e) => setPicked(e.target.checked ? [...picked, m] : picked.filter((x) => x !== m))} />{label(m)}</label>)}</div></fieldset>}
    </>
  );
}
const value = (role: string, picked: string[], custom: boolean) => (role === "viewer" || (custom && role !== "cashier")) && picked.length < modules.length ? picked : null;

export function CopyLink({ link }: { link: string }) {
  const toast = useToast();
  return <Button variant="secondary" size="sm" onClick={async () => { try { await navigator.clipboard.writeText(link); toast("Link copied."); } catch { toast("Copying is blocked by your browser. Select the link and copy it.", "bad"); } }}><Copy className="size-4" aria-hidden />Copy link</Button>;
}
export function InviteButton({ bid, custom }: { bid: string; custom: boolean }) {
  const [open, setOpen] = useState(false), [role, setRole] = useState("cashier"), [picked, setPicked] = useState<string[]>([...modules]), [email, setEmail] = useState("");
  const [sent, setSent] = useState<{ link: string; emailed: boolean } | null>(null);
  const { pending, error, run } = useAction<{ link: string; emailed: boolean }>(setSent);
  const show = () => { setSent(null); setEmail(""); setOpen(true); };
  return (
    <>
      <Button onClick={show}><UserPlus className="size-4" aria-hidden />Invite employee</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Invite an employee">
        {sent ? <div className="space-y-4"><p className="text-sm">{sent.emailed ? `We emailed the invitation to ${email}. You can also share this link.` : `The invitation for ${email} is ready. Send them this link.`}</p><p className="rounded-lg bg-slate-50 p-3 text-sm break-all select-all">{sent.link}</p><p className="text-sm text-muted">It works for 7 days, and only for someone logged in as {email}.</p><div className="flex justify-end gap-2"><CopyLink link={sent.link} /><Button size="sm" onClick={() => setOpen(false)}>Done</Button></div></div>
          : <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => inviteMember(bid, { email, role, modules: value(role, picked, custom) })); }}>
            <Field label="Email address" error={error?.fields?.email}><input type="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" /></Field>
            <Access {...{ role, setRole, picked, setPicked, custom }} />{!error?.fields?.email && <FormError error={error} bid={bid} />}
            <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><SubmitButton pending={pending}>Create invitation</SubmitButton></div>
          </form>}
      </Dialog>
    </>
  );
}
type Member = { id: string; name: string; role: string; modules: string[] | null; branch_id: string | null };
export function MemberButtons({ member: m, custom, branches, canEdit }: { member: Member; custom: boolean; branches: { id: string; name: string }[]; canEdit: boolean }) {
  const [open, setOpen] = useState(false), [role, setRole] = useState(m.role), [picked, setPicked] = useState(m.modules ?? [...modules]), [branch, setBranch] = useState(m.branch_id ?? "");
  const { pending, error, run } = useAction<null>(() => setOpen(false));
  return (
    <span className="inline-flex gap-1">
      {canEdit && <Button variant="ghost" size="sm" onClick={() => { setRole(m.role); setPicked(m.modules ?? [...modules]); setBranch(m.branch_id ?? ""); setOpen(true); }}>Edit access</Button>}
      <ConfirmButton variant="ghost" title={`Remove ${m.name}?`} body="They lose access straight away. Entries they made stay in your records." confirm="Remove" action={removeMember.bind(null, m.id, false)}>Remove</ConfirmButton>
      <Dialog open={open} onClose={() => setOpen(false)} title={`Access for ${m.name}`}>
        <form className="space-y-4 text-left whitespace-normal" onSubmit={(e) => { e.preventDefault(); run(() => updateMember(m.id, { role, modules: value(role, picked, custom), branch_id: branch || null })); }}>
          <Access {...{ role, setRole, picked, setPicked, custom }} />
          {branches.length > 0 && <Field label="Branch" hint="Someone limited to a branch sees only that branch's transactions, not reports or accounts."><select className="field" value={branch} onChange={(e) => setBranch(e.target.value)}><option value="">All branches</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>}
          <FormError error={error} /><div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><SubmitButton pending={pending}>Save access</SubmitButton></div>
        </form>
      </Dialog>
    </span>
  );
}
export function PendingInvite({ id, email, role, expired, until }: { id: string; email: string; role: string; expired: boolean; until: string }) {
  return <li className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm"><span className="min-w-0 flex-1"><span className="block truncate font-medium">{email}</span><span className="text-xs text-muted">{role}, {expired ? "expired" : `valid until ${until}`}</span></span>{!expired && <LinkFor id={id} />}<ConfirmButton variant="ghost" title="Cancel this invitation?" body={`The link for ${email} stops working.`} confirm="Cancel invitation" action={revokeInvitation.bind(null, id)}>Cancel invitation</ConfirmButton></li>;
}
function LinkFor({ id }: { id: string }) { return <CopyLink link={typeof window === "undefined" ? "" : `${window.location.origin}/invite/${id}`} />; }
