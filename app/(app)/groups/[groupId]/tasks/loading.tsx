import { LoadingRegion } from "@/components/app/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

const CARDS = [3, 2, 1, 2, 0, 1, 0];

export default function Loading() {
  return (
    <LoadingRegion className="space-y-4">
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-56" />
        <Skeleton className="h-7 w-24 rounded-lg" />
      </div>
      <div className="-mx-4 overflow-hidden px-4 sm:-mx-6 sm:px-6">
        <div className="flex w-max gap-3">
          {CARDS.map((n, i) => (
            <div key={i} className="w-68 space-y-2 rounded-xl bg-muted/50 p-2">
              <Skeleton className="m-1 h-4 w-24" />
              {Array.from({ length: n }, (_, j) => (
                <Skeleton key={j} className="h-28 rounded-lg bg-background" />
              ))}
              {n === 0 && <div className="h-24" />}
            </div>
          ))}
        </div>
      </div>
    </LoadingRegion>
  );
}
