import Image from "next/image";
import Link from "next/link";
import { siteConfig } from "@/lib/site-config";

export function Logo() {
  return (
    <Link
      href="/"
      aria-label={`${siteConfig.name} home`}
      className="flex shrink-0 items-center"
    >
      {/* Symbol only (mobile) */}
      <Image
        src="/tailor-symbol.png"
        alt=""
        width={40}
        height={40}
        priority
        className="h-10 w-auto shrink-0 object-contain sm:hidden"
      />
      {/* Symbol + name (sm and up) */}
      <Image
        src="/tailor-typography-black.png"
        alt=""
        width={1130}
        height={340}
        priority
        className="hidden h-10 w-auto shrink-0 object-contain sm:block"
      />
    </Link>
  );
}
