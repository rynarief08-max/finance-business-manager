import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { z } from "zod";
import { aiReady, askAssistant } from "@/lib/ai";
import { loadContext } from "@/lib/context";
import { fail, logError, withinLimit } from "@/lib/server";
import { db, getUser, serviceDb } from "@/lib/supabase/server";

export const maxDuration = 120;
const no = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return no("Log in again to continue.", 401);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return no("Request blocked.", 415);
  if (!aiReady()) return no("The AI assistant is not configured. Add ANTHROPIC_API_KEY to the server environment.", 503);
  const admin = serviceDb();
  if (!admin) return no("The AI assistant is not configured. Add SUPABASE_SECRET_KEY to the server environment.", 503);
  const p = z.object({ business: z.uuid(), question: z.string().trim().min(2).max(2000) }).safeParse(await request.json().catch(() => null));
  if (!p.success) return no("Write a question of up to 2,000 characters.", 400);
  if (!(await withinLimit(`ai:${user.id}`, 10, 60))) return no("One moment. You are asking faster than the assistant can answer.", 429);
  const ctx = await loadContext(p.data.business);
  if (!ctx) return no("Business not found.", 404);
  const client = await db();
  // Earlier turns come from the database, not from the browser.
  const { data: past } = await client.from("ai_usage_logs").select("question,answer").eq("business_id", ctx.bid).eq("user_id", user.id).eq("status", "completed").gte("created_at", new Date(Date.now() - 6 * 3600e3).toISOString()).order("created_at", { ascending: false }).limit(5);
  const { data, error } = await client.rpc("ai_begin", { p_business: ctx.bid, p_question: p.data.question });
  if (error) return no((await fail("ai", error)).error, 403);
  const { id, used, quota } = data as { id: string; used: number; quota: number };
  try {
    const a = await askAssistant(ctx, p.data.question, (past ?? []).reverse().map((h) => ({ question: h.question, answer: h.answer! })));
    await admin.from("ai_usage_logs").update({ status: "completed", answer: a.text, model: a.model, input_tokens: a.input, output_tokens: a.output }).eq("id", id);
    return NextResponse.json({ answer: a.text, used, quota });
  } catch (e) {
    await admin.from("ai_usage_logs").update({ status: "failed" }).eq("id", id); // failed questions do not use up quota
    await logError("ai", e);
    if (e instanceof Anthropic.AuthenticationError) return no("The AI key was rejected. Ask the administrator to check ANTHROPIC_API_KEY.", 503);
    if (e instanceof Anthropic.RateLimitError) return no("The AI service is busy. Please try again in a minute.", 503);
    return no("The assistant could not finish this answer. It did not count towards your quota. Please try again.", 502);
  }
}
