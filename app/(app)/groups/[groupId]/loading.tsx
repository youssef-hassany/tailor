import { LoadingRegion } from "@/components/app/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

// Group overview. The header and tabs come from the group layout, which has
// its own skeleton, so switching tabs only swaps this part.
export default function Loading() {
  return (
    <LoadingRegion className="space-y-8">
      <div className="space-y-2">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-4 w-full max-w-2xl" />
        <Skeleton className="h-4 w-full max-w-xl" />
      </div>
      <Skeleton className="h-40 w-full rounded-xl" />
      <div className="flex items-center justify-between gap-3 border-t border-border pt-6">
        <div className="space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-7 w-24 rounded-lg" />
      </div>
    </LoadingRegion>
  );
}
