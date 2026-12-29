import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { safeNext } from "@/lib/next-path";
import { db } from "@/lib/supabase/server";

/** Lands verification and password-reset emails, in either token_hash or PKCE code form. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const next = safeNext(q.get("next"), "/home");
  const client = await db();
  const token_hash = q.get("token_hash"), type = q.get("type"), code = q.get("code");
  let ok = false;
  if (token_hash && (type === "signup" || type === "recovery" || type === "email" || type === "email_change")) ok = !(await client.auth.verifyOtp({ type: type as EmailOtpType, token_hash })).error;
  else if (code) ok = !(await client.auth.exchangeCodeForSession(code)).error;
  return NextResponse.redirect(new URL(ok ? next : "/login?error=link", env.siteUrl));
}
