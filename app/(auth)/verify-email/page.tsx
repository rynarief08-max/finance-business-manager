import { redirect } from "next/navigation";
import { CheckEmail } from "../forms";
export const metadata = { title: "Verify your email" };
export default async function Page({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { email } = await searchParams;
  if (!email) redirect("/login");
  return <CheckEmail email={email.slice(0, 200)} />;
}
