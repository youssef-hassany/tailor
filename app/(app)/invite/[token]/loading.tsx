import { LoadingRegion } from "@/components/app/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <LoadingRegion className="mx-auto mt-10 flex max-w-sm flex-col items-center gap-4 rounded-xl border border-border p-6">
      <Skeleton className="size-8 rounded-full" />
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-4 w-20" />
      <Skeleton className="h-8 w-full rounded-lg" />
    </LoadingRegion>
  );
}
