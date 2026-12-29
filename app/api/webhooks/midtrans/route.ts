import { NextResponse } from "next/server";
import { syncOrder, validSignature } from "@/lib/midtrans";
import { logError } from "@/lib/server";

export async function POST(request: Request) {
  const n = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!n || typeof n.order_id !== "string") return NextResponse.json({ error: "Bad request" }, { status: 400 });
  if (!validSignature(n)) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  try { return NextResponse.json({ result: await syncOrder(n.order_id) }); }
  catch (e) { await logError("payment-webhook", e); return NextResponse.json({ error: "Try again" }, { status: 500 }); } // Midtrans retries on 5xx
}
