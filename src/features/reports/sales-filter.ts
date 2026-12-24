import type { Prisma } from "@/lib/generated/prisma/client";

/**
 * What counts as a sale everywhere numbers are shown: paid and not cancelled.
 * Always combine it with a range on `paidAt`, which every paid order has.
 */
export const SOLD = {
  paymentStatus: "SUDAH_BAYAR",
  status: { not: "DIBATALKAN" },
  paidAt: { not: null },
} satisfies Prisma.OrderWhereInput;
