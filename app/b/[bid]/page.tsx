import { redirect } from "next/navigation";
import { getContext, homePath } from "@/lib/context";
export default async function Page({ params }: { params: Promise<{ bid: string }> }) { redirect(homePath(await getContext((await params).bid))); }
