"use client";
import type { Result } from "@/lib/server";
import { ConfirmButton, useCloseView } from "./client";

/** A confirmed action inside a detail drawer; closes the drawer when the record is gone. */
export function DrawerAction({ label, title, body, confirm, action, stay }: { label: string; title: string; body: string; confirm: string; action: () => Promise<Result<unknown>>; stay?: boolean }) {
  const close = useCloseView();
  return <ConfirmButton variant="ghost" title={title} body={body} confirm={confirm} action={action} onDone={stay ? undefined : close}>{label}</ConfirmButton>;
}
