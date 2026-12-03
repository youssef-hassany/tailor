"use client";

import Image from "next/image";
import { useState } from "react";
import { initials } from "@/lib/profile";
import { cn } from "@/lib/utils";

type Props = {
  name: string;
  imageUrl?: string | null;
  size?: number;
  className?: string;
};

// Profile picture with an initials fallback (no image, or the URL fails to load).
// Images are user-supplied URLs, so they are loaded directly by the browser
// (`unoptimized`): the Next.js server never fetches them.
export function UserAvatar({ name, imageUrl, size = 32, className }: Props) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = imageUrl && failedUrl !== imageUrl;

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted font-semibold text-muted-foreground select-none",
        className,
      )}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
      aria-hidden="true"
    >
      {showImage ? (
        <Image
          src={imageUrl}
          alt=""
          width={size}
          height={size}
          unoptimized
          referrerPolicy="no-referrer"
          className="size-full object-cover"
          onError={() => setFailedUrl(imageUrl)}
        />
      ) : (
        initials(name)
      )}
    </span>
  );
}
