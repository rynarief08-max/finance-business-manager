import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Toaster } from "@/components/client";
import { env } from "@/lib/env";

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: { default: "Finance Business Manager", template: "%s · Finance Business Manager" },
  description: "Income, expenses, cash, debts and reports for Indonesian businesses, in one place.",
};
export const viewport: Viewport = { themeColor: "#14213d", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><Toaster>{children}</Toaster></body></html>;
}
