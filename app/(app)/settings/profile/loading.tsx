import { FieldSkeleton, LoadingRegion, TitleSkeleton } from "@/components/app/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <LoadingRegion className="block max-w-md space-y-8">
      <TitleSkeleton />
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Skeleton className="size-[72px] rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-7 w-32 rounded-lg" />
          </div>
        </div>
        <FieldSkeleton />
        <Skeleton className="h-8 w-20 rounded-lg" />
      </div>
    </LoadingRegion>
  );
}
