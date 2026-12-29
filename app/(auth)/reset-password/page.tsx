import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { ResetForm } from "../forms";
export const metadata = { title: "Choose a new password" };
export default async function Page() { if (!(await getUser())) redirect("/forgot-password"); return <ResetForm />; }
