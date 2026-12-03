import { FieldSkeleton, LoadingRegion, TitleSkeleton } from "@/components/app/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <LoadingRegion className="block max-w-lg space-y-8">
      <TitleSkeleton />
      <div className="space-y-6">
        <FieldSkeleton />
        <FieldSkeleton tall />
        <div className="space-y-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-16 w-full rounded-lg" />
          <Skeleton className="h-16 w-full rounded-lg" />
        </div>
        <Skeleton className="h-8 w-32 rounded-lg" />
      </div>
    </LoadingRegion>
  );
}
