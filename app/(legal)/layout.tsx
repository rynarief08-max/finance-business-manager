import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site";
import { legalReady } from "@/lib/company";

export const dynamic = "force-dynamic"; // links and pages read the same settings at the same moment
const pages = [["/terms", "Syarat Layanan"], ["/privacy", "Kebijakan Privasi"], ["/refunds", "Kebijakan Refund"], ["/contact", "Kontak"]];
export default function Layout({ children }: { children: React.ReactNode }) {
  if (!legalReady) notFound();
  return (
    <><SiteHeader />
      <main lang="id" className="mx-auto max-w-3xl px-4 pt-6 sm:px-6">
        <nav aria-label="Halaman hukum" className="mb-8 flex flex-wrap gap-x-5 gap-y-1 border-b pb-3 text-sm">{pages.map(([href, name]) => <Link key={href} href={href} className="py-1.5 text-muted hover:text-ink">{name}</Link>)}</nav>
        {children}
      </main><SiteFooter /></>
  );
}
