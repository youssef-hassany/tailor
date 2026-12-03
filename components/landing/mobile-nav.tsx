"use client";

import Image from "next/image";
import Link from "next/link";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { siteConfig } from "@/lib/site-config";

export function MobileNav() {
  return (
    <Sheet>
      <SheetTrigger
        render={<Button variant="ghost" size="icon" className="md:hidden" />}
      >
        <Menu className="size-5" />
        <span className="sr-only">Open menu</span>
      </SheetTrigger>
      <SheetContent side="right" className="w-[300px]">
        <SheetHeader>
          <SheetTitle className="sr-only">{siteConfig.name}</SheetTitle>
          <SheetDescription className="sr-only">
            Site navigation
          </SheetDescription>
          <Image
            src="/tailor-symbol.png"
            alt=""
            width={28}
            height={28}
            className="h-7 w-auto self-start"
          />
        </SheetHeader>

        <nav className="flex flex-col gap-1 px-4">
          {siteConfig.nav.map((item) => (
            <SheetClose
              key={item.href}
              nativeButton={false}
              render={
                <Link
                  href={item.href}
                  className="rounded-md px-3 py-2.5 text-base font-medium text-foreground/80 transition-colors hover:bg-accent hover:text-foreground"
                />
              }
            >
              {item.label}
            </SheetClose>
          ))}
        </nav>

        <div className="mt-auto flex flex-col gap-2 p-4">
          <SheetClose
            nativeButton={false}
            render={
              <Button
                variant="outline"
                nativeButton={false}
                render={<Link href={siteConfig.auth.signIn.href} />}
              />
            }
          >
            {siteConfig.auth.signIn.label}
          </SheetClose>
          <SheetClose
            nativeButton={false}
            render={
              <Button
                nativeButton={false}
                render={<Link href={siteConfig.auth.cta.href} />}
              />
            }
          >
            {siteConfig.auth.cta.label}
          </SheetClose>
        </div>
      </SheetContent>
    </Sheet>
  );
}
