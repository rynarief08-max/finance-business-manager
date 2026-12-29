import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { logError, withinLimit } from "@/lib/server";
import { db, getUser, serviceDb } from "@/lib/supabase/server";

const no = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** The type comes from the file's first bytes, never from its name or the browser's claim. */
function sniff(b: Uint8Array): [mime: string, ext: string] | null {
  const is = (sig: number[], at = 0) => sig.every((x, i) => b[at + i] === x);
  if (is([0xff, 0xd8, 0xff])) return ["image/jpeg", "jpg"];
  if (is([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return ["image/png", "png"];
  if (is([0x52, 0x49, 0x46, 0x46]) && is([0x57, 0x45, 0x42, 0x50], 8)) return ["image/webp", "webp"];
  if (is([0x25, 0x50, 0x44, 0x46, 0x2d])) return ["application/pdf", "pdf"];
  return null;
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host") && origin !== env.siteUrl) return no("Request blocked.", 403);
  const user = await getUser();
  if (!user) return no("Log in again to upload.", 401);
  const admin = serviceDb();
  if (!admin) return no("File uploads are not configured yet (SUPABASE_SECRET_KEY is missing).", 503);
  if (!(await withinLimit(`upload:${user.id}`, 60, 600))) return no("Too many uploads. Please wait a few minutes.", 429);

  const form = await request.formData().catch(() => null);
  const file = form?.get("file"), kind = String(form?.get("kind")), id = String(form?.get("id"));
  if (!(file instanceof File) || !file.size) return no("Choose a file.");
  const image = kind === "avatar" || kind === "logo";
  const max = image ? 2 : 4;
  if (file.size > max * 1048576) return no(`The file is larger than ${max} MB.`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const found = sniff(bytes);
  if (!found || (image && found[1] === "pdf")) return no(image ? "Use a JPG, PNG or WebP image." : "Use a JPG, PNG, WebP or PDF file.");
  const [contentType, ext] = found;

  const client = await db();
  const permissions = async (bid: string) => ((await client.rpc("business_context", { p_business: bid })).data as { permissions: string[] } | null)?.permissions ?? [];
  const name = file.name.replace(/[^\w.\- ()]/g, "_").slice(-120) || `file.${ext}`;
  try {
    if (kind === "transaction") {
      const { data: t } = await client.from("transactions").select("id,business_id,created_by").eq("id", id).maybeSingle(); // RLS: only visible rows
      const can = t ? await permissions(t.business_id) : [];
      if (!t || !(can.includes("tx.write") || (t.created_by === user.id && can.includes("income.create")))) return no("You do not have permission to do this.", 403);
      const { count } = await admin.from("transaction_attachments").select("id", { count: "exact", head: true }).eq("transaction_id", id);
      if ((count ?? 0) >= 10) return no("A transaction can have up to 10 attachments.");
      const path = `${t.business_id}/transactions/${randomUUID()}.${ext}`;
      const up = await admin.storage.from("attachments").upload(path, bytes, { contentType });
      if (up.error) throw up.error;
      const { error } = await admin.from("transaction_attachments").insert({ business_id: t.business_id, transaction_id: id, path, file_name: name, mime_type: contentType, size_bytes: file.size, uploaded_by: user.id });
      if (error) { await admin.storage.from("attachments").remove([path]); throw error; }
    } else if (kind === "asset") {
      const { data: a } = await client.from("assets").select("id,business_id,attachment_path").eq("id", id).maybeSingle();
      if (!a || !(await permissions(a.business_id)).includes("assets.write")) return no("You do not have permission to do this.", 403);
      const path = `${a.business_id}/assets/${randomUUID()}.${ext}`;
      const up = await admin.storage.from("attachments").upload(path, bytes, { contentType });
      if (up.error) throw up.error;
      const { error } = await admin.from("assets").update({ attachment_path: path, attachment_name: name }).eq("id", id);
      if (error) throw error;
      if (a.attachment_path) await admin.storage.from("attachments").remove([a.attachment_path]);
    } else if (image) {
      if (kind === "logo" && !(await permissions(id)).includes("settings.manage")) return no("You do not have permission to do this.", 403);
      const path = `${kind}/${kind === "logo" ? id : user.id}/${randomUUID()}.${ext}`;
      const up = await admin.storage.from("branding").upload(path, bytes, { contentType });
      if (up.error) throw up.error;
      const old = kind === "logo" ? (await admin.from("businesses").select("logo_path").eq("id", id).single()).data?.logo_path : (await admin.from("profiles").select("avatar_path").eq("id", user.id).single()).data?.avatar_path;
      const { error } = kind === "logo" ? await admin.from("businesses").update({ logo_path: path }).eq("id", id) : await admin.from("profiles").update({ avatar_path: path }).eq("id", user.id);
      if (error) throw error;
      if (old) await admin.storage.from("branding").remove([old]);
    } else return no("Unknown upload.");
  } catch (e) { await logError("upload", e); return no("The file could not be stored. Please try again.", 500); }
  return NextResponse.json({ ok: true });
}
