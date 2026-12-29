import Link from "next/link";
import { Logo } from "@/components/ui";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center px-4 py-10 sm:justify-center">
      <Link href="/" className="mb-8 rounded-lg"><Logo /></Link>
      <div className="card w-full max-w-md p-6 sm:p-8">{children}</div>
    </main>
  );
}
