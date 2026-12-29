import { NextResponse, type NextRequest } from "next/server";
import { db, serviceDb } from "@/lib/supabase/server";

/** RLS decides whether the row is visible; only then is a one-minute link created. */
export async function GET(request: NextRequest) {
  const kind = request.nextUrl.searchParams.get("kind"), id = request.nextUrl.searchParams.get("id") ?? "";
  const client = await db();
  const missing = () => new NextResponse("File not found", { status: 404 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return missing();
  const path = kind === "asset" ? (await client.from("assets").select("attachment_path").eq("id", id).maybeSingle()).data?.attachment_path : (await client.from("transaction_attachments").select("path").eq("id", id).maybeSingle()).data?.path;
  const signed = path ? await serviceDb()?.storage.from("attachments").createSignedUrl(path, 60) : null;
  return signed?.data ? NextResponse.redirect(signed.data.signedUrl) : missing();
}
