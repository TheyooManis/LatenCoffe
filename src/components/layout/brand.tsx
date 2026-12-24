import { cn } from "@/lib/utils";

/** The shop's name set the way its cups carry it. Colour follows the parent. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex flex-col font-display text-2xl", className)}>
      Laten
      <span className="text-[0.42em] tracking-[0.12em]">Coffee &amp; Foods</span>
    </span>
  );
}
