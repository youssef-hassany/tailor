import { Suspense } from "react";
import { Logo } from "@/components/landing/logo";
import { UserMenu } from "@/components/app/user-menu";
import { Skeleton } from "@/components/ui/skeleton";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          {/* The user menu reads the session cookie; cacheComponents requires
              runtime data in a layout to be inside its own <Suspense>. */}
          <Suspense
            fallback={
              <div className="flex items-center gap-2 px-2" aria-hidden="true">
                <Skeleton className="size-7 rounded-full" />
                <Skeleton className="hidden h-4 w-20 sm:block" />
                <Skeleton className="ml-2 size-8 rounded-lg" />
              </div>
            }
          >
            <UserMenu />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
  );
}
