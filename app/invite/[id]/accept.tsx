"use client";
import { FormError, SubmitButton, useAction } from "@/components/client";
import type { Result } from "@/lib/server";
export function Accept({ action }: { action: () => Promise<Result<null>> }) {
  const { pending, error, run } = useAction<null>();
  return <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(action); }}><FormError error={error} /><SubmitButton pending={pending} className="w-full">Accept invitation</SubmitButton></form>;
}
