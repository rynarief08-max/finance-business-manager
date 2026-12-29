import "server-only";
import { label } from "./format";
import { logError } from "./server";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Returns false when email is not configured or fails; the owner can still copy the link. */
export async function sendInvitation(to: string, business: string, role: string, link: string) {
  const key = process.env.RESEND_API_KEY, from = process.env.EMAIL_FROM;
  if (!key || !from) return false;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(10000),
      body: JSON.stringify({ from, to, subject: `Join ${business.replace(/[\r\n]/g, " ")} on Finance Business Manager`, html: `<p>You are invited to join <strong>${esc(business)}</strong> as ${label(role)}.</p><p><a href="${link}">Accept the invitation</a></p><p>The link works for 7 days, for this email address only.</p>` }),
    });
    if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 300)}`);
    return true;
  } catch (e) { await logError("email", e); return false; }
}
