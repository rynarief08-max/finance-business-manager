import { Notice, PageHeader, Upgrade } from "@/components/ui";
import { aiReady } from "@/lib/ai";
import { getContext } from "@/lib/context";
import { db } from "@/lib/supabase/server";
import { Chat } from "./chat";
export const metadata = { title: "AI assistant" };
export default async function Page({ params }: { params: Promise<{ bid: string }> }) {
  const ctx = await getContext((await params).bid, "reports.read");
  const head = <PageHeader title="AI assistant" description="Ask about your own numbers. Answers come from this business's records." />;
  if (!ctx.has("ai")) return <>{head}<Upgrade bid={ctx.bid} owner={ctx.role === "owner"} title="The AI assistant is part of the Business plan">Ask questions such as why expenses rose, and get answers based on your records.</Upgrade></>;
  if (!ctx.can("ai.use")) return <>{head}<Notice>Your role does not include the AI assistant. Ask the owner to change your access.</Notice></>;
  if (!aiReady()) return <>{head}<Notice tone="warn"><strong className="font-semibold">The AI assistant is not configured yet.</strong> The person who runs this server needs to add <code>ANTHROPIC_API_KEY</code> to the environment and redeploy. Everything else keeps working.</Notice></>;
  const client = await db();
  const [{ data: usage }, { data: past }] = await Promise.all([client.rpc("ai_usage", { p_business: ctx.bid }), client.from("ai_usage_logs").select("id,question,answer").eq("business_id", ctx.bid).eq("status", "completed").order("created_at", { ascending: false }).limit(20)]);
  return <>{head}<Chat bid={ctx.bid} usage={usage as { used: number; quota: number }} history={(past ?? []).reverse()} /></>;
}
