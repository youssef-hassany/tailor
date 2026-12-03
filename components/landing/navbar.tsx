import Link from "next/link";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/lib/site-config";
import { Logo } from "./logo";
import { MobileNav } from "./mobile-nav";

export function Navbar() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/60 bg-background/80 backdrop-blur-md supports-backdrop-filter:bg-background/60">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-10">
          <Logo />
          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {siteConfig.nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            render={<Link href={siteConfig.auth.signIn.href} />}
            className="hidden md:inline-flex"
          >
            {siteConfig.auth.signIn.label}
          </Button>
          <Button
            size="sm"
            render={<Link href={siteConfig.auth.cta.href} />}
            className="hidden md:inline-flex"
          >
            {siteConfig.auth.cta.label}
          </Button>
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
