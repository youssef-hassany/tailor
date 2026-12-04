import { CardSkeleton, LoadingRegion, TitleSkeleton } from "@/components/app/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <LoadingRegion className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <TitleSkeleton />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-36 rounded-lg" />
          <Skeleton className="h-8 w-28 rounded-lg" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <CardSkeleton key={i} className="h-60 rounded-2xl" />
        ))}
      </div>
    </LoadingRegion>
  );
}
