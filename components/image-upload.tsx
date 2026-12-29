"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "./client";
import { upload } from "./transaction-form";
import { Button } from "./ui";

export function ImageUpload({ kind, id, src, name }: { kind: "avatar" | "logo"; id: string; src: string | null; name: string }) {
  const input = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false), toast = useToast(), router = useRouter();
  const what = kind === "logo" ? "logo" : "photo";
  return (
    <div className="flex items-center gap-4">
      {src ? <img src={src} alt={`Current ${what}`} className={`size-16 border object-cover ${kind === "logo" ? "rounded-xl object-contain" : "rounded-full"}`} /> : <span className={`flex size-16 items-center justify-center bg-slate-100 text-xl font-semibold text-muted ${kind === "logo" ? "rounded-xl" : "rounded-full"}`} aria-hidden>{(name || "?").slice(0, 1).toUpperCase()}</span>}
      <div><Button variant="secondary" size="sm" disabled={busy} onClick={() => input.current?.click()}>{busy ? "Uploading…" : src ? `Change ${what}` : `Upload ${what}`}</Button><p className="mt-1.5 text-xs text-muted">JPG, PNG or WebP, up to 2 MB.</p></div>
      <input ref={input} type="file" hidden aria-label={`Upload ${what}`} accept="image/jpeg,image/png,image/webp" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; setBusy(true); const err = await upload(kind, id, f); setBusy(false); toast(err ?? `Your ${what} is updated.`, err ? "bad" : "good"); router.refresh(); }} />
    </div>
  );
}
