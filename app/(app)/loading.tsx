// Wraps every page in the (app) group in a <Suspense> boundary. These pages
// read the session cookie, which cacheComponents requires inside Suspense.
export default function Loading() {
  return (
    <div className="flex min-h-svh items-center justify-center text-sm text-muted-foreground">
      Loading…
    </div>
  );
}
