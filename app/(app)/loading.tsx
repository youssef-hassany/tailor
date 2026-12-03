// Wraps every page in the (app) group in a <Suspense> boundary. These pages
// read the session cookie, which cacheComponents requires inside Suspense.
// Rendered inside app/(app)/layout.tsx, below the header.
export default function Loading() {
  return (
    <div className="py-24 text-center text-sm text-muted-foreground">
      Loading…
    </div>
  );
}
