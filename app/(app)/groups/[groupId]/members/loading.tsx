import { ListSkeleton, LoadingRegion } from "@/components/app/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <LoadingRegion className="space-y-3">
      <Skeleton className="h-4 w-24" />
      <ListSkeleton rows={4}>
        {(i) => (
          <>
            <Skeleton className="size-9 rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-32" />
              <div className="flex gap-1">
                {Array.from({ length: 3 - (i % 3) }, (_, j) => (
                  <Skeleton key={j} className="h-5 w-16" />
                ))}
              </div>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <Skeleton className="h-7 w-24 rounded-lg" />
              <Skeleton className="h-8 w-28 rounded-lg" />
            </div>
          </>
        )}
      </ListSkeleton>
    </LoadingRegion>
  );
}
