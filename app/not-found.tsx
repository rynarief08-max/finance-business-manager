import { LinkButton } from "@/components/ui";
export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-24 text-center"><h1 className="text-xl font-semibold">Page not found</h1>
      <p className="mt-2 text-sm text-muted">It may have been removed, or you may not have access to it.</p><LinkButton className="mt-6" href="/home">Go to your business</LinkButton></main>
  );
}
