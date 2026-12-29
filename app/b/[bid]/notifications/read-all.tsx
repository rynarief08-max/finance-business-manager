"use client";
import { markRead } from "@/actions/business";
import { useAction } from "@/components/client";
import { Button } from "@/components/ui";
export function ReadAll() { const { pending, run } = useAction<null>(); return <Button variant="secondary" disabled={pending} onClick={() => run(() => markRead("all"), false)}>Mark all as read</Button>; }
