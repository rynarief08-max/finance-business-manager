"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui";

const ideas = ["How much profit did my business make this month?", "What is my biggest expense category?", "Why did my expenses increase?", "Compare this month with last month.", "What is my current cash flow situation?", "How much revenue do I need to reach my profit target?", "How can I spend more efficiently?"];
type Turn = { id: string; question: string; answer: string | null; error?: string };
export function Chat({ bid, usage, history }: { bid: string; usage: { used: number; quota: number }; history: Turn[] }) {
  const [turns, setTurns] = useState(history), [used, setUsed] = useState(usage.used), [text, setText] = useState(""), [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (turns.length) end.current?.scrollIntoView({ block: "end" }); }, [turns]);
  async function ask(question: string) {
    if (!question.trim() || busy) return;
    const id = crypto.randomUUID();
    setBusy(true); setText(""); setTurns((t) => [...t, { id, question, answer: null }]);
    let patch: Partial<Turn>;
    try {
      const r = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ business: bid, question }) });
      const d = await r.json(); patch = r.ok ? { answer: d.answer } : { error: d.error }; if (r.ok) setUsed(d.used);
    } catch { patch = { error: "Could not reach the assistant. Check your connection and try again." }; }
    setTurns((t) => t.map((x) => (x.id === id ? { ...x, ...patch } : x))); setBusy(false);
    if (patch.error) setText(question);
  }
  const left = Math.max(0, usage.quota - used);
  return (
    <div className="card mx-auto flex min-h-[60dvh] max-w-3xl flex-col">
      <div className="flex-1 space-y-7 p-5 sm:p-7" aria-live="polite">
        {!turns.length && <div><h2 className="font-semibold">What would you like to know?</h2><ul className="mt-4 flex flex-wrap gap-2">{ideas.map((i) => <li key={i}><button type="button" onClick={() => ask(i)} className="min-h-10 rounded-lg border px-3 py-2 text-left text-sm hover:border-brand hover:bg-brand-soft">{i}</button></li>)}</ul></div>}
        {turns.map((t) => <div key={t.id} className="space-y-3"><p className="ml-auto w-fit max-w-[85%] rounded-xl bg-brand-soft px-4 py-2.5 text-sm whitespace-pre-wrap">{t.question}</p>
          {t.answer ? <p className="max-w-prose text-sm leading-relaxed whitespace-pre-wrap">{t.answer}</p> : t.error ? <p role="alert" className="text-sm text-bad-ink">{t.error}</p> : <p className="flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" aria-hidden />Checking your records…</p>}</div>)}
        <div ref={end} />
      </div>
      <form className="sticky bottom-0 rounded-b-xl border-t bg-white p-4" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
        <div className="flex items-end gap-2"><textarea aria-label="Your question" className="field max-h-40" rows={1} maxLength={2000} value={text} disabled={!left} placeholder={left ? "Ask about income, expenses, cash or debts" : "You have used this month's questions"} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(text); } }} /><Button type="submit" aria-label="Send" className="size-10 shrink-0 px-0" disabled={busy || !text.trim() || !left}><ArrowUp className="size-4" /></Button></div>
        <p className="mt-2 text-xs text-muted">{left} of {usage.quota} questions left this month. AI can be wrong, so check important figures in your reports. Questions and the figures needed to answer them are sent to the AI provider.</p>
      </form>
    </div>
  );
}
