import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { logError } from "@/lib/server";
import { serviceDb } from "@/lib/supabase/server";

export const maxDuration = 60;
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET, got = Buffer.from(request.headers.get("authorization") ?? ""), want = Buffer.from(`Bearer ${secret}`);
  if (!secret || got.length !== want.length || !timingSafeEqual(got, want)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = serviceDb();
  if (!admin) return NextResponse.json({ error: "Not configured" }, { status: 503 });
  const { data, error } = await admin.rpc("refresh_all_notifications");
  if (error) { await logError("cron", error); return NextResponse.json({ error: "Failed" }, { status: 500 }); }
  return NextResponse.json({ businesses: data });
}
