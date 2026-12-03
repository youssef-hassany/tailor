import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

// Building blocks for loading.tsx files. Each mirrors the size and spacing of
// the real UI so nothing jumps when the content arrives.

/** Announces loading to screen readers; the shapes themselves are hidden from them. */
export function LoadingRegion({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading…</span>
      {/* The layout classes go here so spacing (space-y-*) applies to the shapes. */}
      <div aria-hidden="true" className={className}>
        {children}
      </div>
    </div>
  );
}

/** Page title (h1, text-2xl) and its one-line description. */
export function TitleSkeleton({ description = true }: { description?: boolean }) {
  return (
    <div className="space-y-2">
      <Skeleton className="h-8 w-56" />
      {description && <Skeleton className="h-4 w-80 max-w-full" />}
    </div>
  );
}

/** A rounded-xl bordered card like the dashboard's group cards. */
export function CardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("flex h-full flex-col gap-3 rounded-xl border border-border p-4", className)}>
      <Skeleton className="h-5 w-2/3" />
      <Skeleton className="h-4 w-full" />
      <div className="mt-auto flex gap-2 pt-2">
        <Skeleton className="h-5 w-14 rounded-full" />
        <Skeleton className="h-5 w-16 rounded-full" />
        <Skeleton className="h-5 w-20" />
      </div>
    </div>
  );
}

/** A bordered, divided list with `rows` rows. */
export function ListSkeleton({ rows, children }: { rows: number; children: (i: number) => React.ReactNode }) {
  return (
    <div className="divide-y divide-border rounded-xl border border-border">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3">
          {children(i)}
        </div>
      ))}
    </div>
  );
}

/** Label + input. */
export function FieldSkeleton({ tall = false }: { tall?: boolean }) {
  return (
    <div className="space-y-2">
      <Skeleton className="h-4 w-24" />
      <Skeleton className={cn("w-full rounded-lg", tall ? "h-20" : "h-8")} />
    </div>
  );
}

/** The group header in app/(app)/groups/[groupId]/layout.tsx: name, badges, tabs. */
export function GroupHeaderSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="space-y-2">
        <Skeleton className="h-8 w-64 max-w-full" />
        <div className="flex gap-2">
          <Skeleton className="h-5 w-14 rounded-full" />
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-20" />
        </div>
      </div>
      <div className="flex gap-1 border-b border-border pb-2">
        <Skeleton className="mx-3 h-5 w-16" />
        <Skeleton className="mx-3 h-5 w-16" />
        <Skeleton className="mx-3 h-5 w-14" />
      </div>
    </div>
  );
}
