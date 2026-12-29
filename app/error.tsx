"use client";
import { Button } from "@/components/ui";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-md px-4 py-24 text-center"><h1 className="text-xl font-semibold">This page could not load</h1>
      <p className="mt-2 text-sm text-muted">Your data is safe. Try again, and contact support if it keeps happening.</p><Button className="mt-6" onClick={reset}>Try again</Button></main>
  );
}
