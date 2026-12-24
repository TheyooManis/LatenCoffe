import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/lib/generated/prisma/client";

/**
 * The open drawer, row-locked until the transaction ends. A payment and a
 * closing count therefore always happen one after the other.
 */
export async function lockOpenShift(tx: Prisma.TransactionClient) {
  const rows = await tx.$queryRaw<{ id: string; openingCash: number }[]>`
    SELECT "id", "openingCash" FROM "CashShift" WHERE "closedAt" IS NULL FOR UPDATE`;
  return rows[0] ?? null;
}

/** What the drawer should hold: float + cash sales - cash refunds. */
export async function expectedCash(
  db: Prisma.TransactionClient,
  shift: { id: string; openingCash: number },
) {
  // Includes orders cancelled later: that money did come in, and its way out
  // is counted by the refund query.
  const sales = await db.order.aggregate({
    where: {
      shiftId: shift.id,
      paymentMethod: "TUNAI",
      paymentStatus: "SUDAH_BAYAR",
    },
    _sum: { totalAmount: true },
  });
  const refunds = await db.order.aggregate({
    where: { refundShiftId: shift.id },
    _sum: { totalAmount: true },
  });

  const cashIn = sales._sum.totalAmount ?? 0;
  const cashOut = refunds._sum.totalAmount ?? 0;
  return { cashIn, cashOut, expected: shift.openingCash + cashIn - cashOut };
}

export type OpenShiftView = {
  openedByName: string;
  openedAt: string;
  openingCash: number;
  cashIn: number;
  cashOut: number;
  expected: number;
};

export async function getOpenShift(): Promise<OpenShiftView | null> {
  const shift = await prisma.cashShift.findFirst({ where: { closedAt: null } });
  if (!shift) return null;

  return {
    openedByName: shift.openedByName,
    openedAt: shift.openedAt.toISOString(),
    openingCash: shift.openingCash,
    ...(await expectedCash(prisma, shift)),
  };
}
