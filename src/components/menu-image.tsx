import Image from "next/image";
import { cn } from "@/lib/utils";

const OPTIMIZABLE_PREFIX = process.env.NEXT_PUBLIC_MENU_IMAGE_PREFIX;

/**
 * Menu photo that fills its (relatively positioned) parent.
 *
 * The owner uploads straight from a phone camera, so originals can be several
 * megabytes; the optimizer serves a size that fits `sizes`. Images from any
 * other host are shown untouched, because next/image refuses unknown hosts.
 */
export function MenuImage({
  src,
  alt = "",
  sizes,
  eager = false,
  className,
}: {
  src: string;
  alt?: string;
  sizes: string;
  /** For photos visible right away, so they do not wait for the page to settle. */
  eager?: boolean;
  className?: string;
}) {
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      quality={60}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : undefined}
      unoptimized={!OPTIMIZABLE_PREFIX || !src.startsWith(OPTIMIZABLE_PREFIX)}
      className={cn("object-cover", className)}
    />
  );
}
