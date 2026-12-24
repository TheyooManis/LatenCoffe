"use client";

import dynamic from "next/dynamic";

/** Messages only ever follow a tap, so their code does not delay the page. */
export const LazyToaster = dynamic(
  () => import("@/components/ui/sonner").then((m) => m.Toaster),
  { ssr: false },
);