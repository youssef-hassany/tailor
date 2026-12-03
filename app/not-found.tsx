import Link from "next/link";
import { Button } from "@/components/ui/button";

// Also shown for groups the visitor isn't a member of (requireMembership),
// so private groups can't be told apart from ones that don't exist.
export default function NotFound() {
  return (
    <div className="flex min-h-[60svh] flex-col items-center justify-center gap-3 px-4 text-center">
      <p className="text-sm font-medium text-muted-foreground">404</p>
      <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        This page doesn&apos;t exist, or you don&apos;t have access to it.
      </p>
      <Button className="mt-2" nativeButton={false} render={<Link href="/dashboard" />}>
        Go to dashboard
      </Button>
    </div>
  );
}
