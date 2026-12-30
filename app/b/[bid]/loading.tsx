import { Skeleton } from "@/components/ui";
export default function Loading() {
  return <div aria-busy="true" aria-label="Loading"><Skeleton className="h-8 w-52" /><Skeleton className="mt-3 h-4 w-72" /><div className="mt-8 grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div><Skeleton className="mt-6 h-80 rounded-xl" /></div>;
}
