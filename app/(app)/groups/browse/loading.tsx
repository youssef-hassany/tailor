import { ListSkeleton, LoadingRegion, TitleSkeleton } from "@/components/app/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <LoadingRegion className="space-y-8">
      <TitleSkeleton />
      <ListSkeleton rows={5}>
        {() => (
          <>
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-full max-w-md" />
              <Skeleton className="h-3 w-20" />
            </div>
            <Skeleton className="h-7 w-14 rounded-lg" />
          </>
        )}
      </ListSkeleton>
    </LoadingRegion>
  );
}
