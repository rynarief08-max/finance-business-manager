"use client";
import { useState } from "react";
import { replyTicket } from "@/actions/business";
import { date } from "@/lib/format";
import { FormError, SubmitButton, useAction } from "./client";
import { cx } from "./ui";

export type Message = { id: string; from_staff: boolean; body: string; created_at: string };
export function Conversation({ id, messages, staff }: { id: string; messages: Message[]; staff?: boolean }) {
  const [text, setText] = useState("");
  const { pending, error, run } = useAction<null>(() => setText(""));
  return (
    <div className="space-y-5">
      <ol className="space-y-4">{messages.map((m) => <li key={m.id} className={cx("rounded-xl p-3.5 text-sm", m.from_staff ? "bg-brand-soft" : "bg-slate-50")}><p className="mb-1 text-xs text-muted">{m.from_staff ? "Support" : staff ? "Customer" : "You"}, {date(m.created_at, undefined, true)}</p><p className="break-words whitespace-pre-wrap">{m.body}</p></li>)}</ol>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(() => replyTicket(id, text)); }}><textarea aria-label="Reply" className="field" rows={4} maxLength={5000} required value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a reply" /><FormError error={error} /><SubmitButton pending={pending}>Send reply</SubmitButton></form>
    </div>
  );
}
