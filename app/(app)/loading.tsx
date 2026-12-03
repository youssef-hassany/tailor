import { LoadingRegion, TitleSkeleton } from "@/components/app/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

// Fallback for (app) pages without their own loading.tsx. These pages read the
// session cookie, which cacheComponents requires inside a Suspense boundary;
// this file is that boundary. Rendered below the header.
export default function Loading() {
  return (
    <LoadingRegion className="space-y-8">
      <TitleSkeleton />
      <div className="space-y-3">
        <Skeleton className="h-4 w-full max-w-xl" />
        <Skeleton className="h-4 w-full max-w-lg" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
    </LoadingRegion>
  );
}
