"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { runAction, UserError } from "@/lib/action-result";
import { requireUser } from "@/features/auth/guards";
import {
  payOrder,
  voidOrder,
  type PaymentInput,
} from "@/features/orders/order-service";
import type { OrderStatus } from "@/lib/generated/prisma/enums";

/** Kasir/dapur may only move an order forward, never back. */
const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  DITERIMA: "DIPROSES",
  DIPROSES: "SELESAI",
};

export async function advanceOrderStatus(
  orderId: string,
  currentStatus: OrderStatus,
) {
  return runAction(async () => {
    await requireUser();

    const nextStatus = NEXT_STATUS[currentStatus];
    if (!nextStatus) throw new UserError("Pesanan ini sudah selesai.");

    // Guarded on currentStatus so two staff advancing the same order at once
    // can't skip a step — the second update matches no row and is rejected.
    // Unpaid orders are held back so nothing is made before it is paid for.
    const result = await prisma.order.updateMany({
      where: {
        id: orderId,
        status: currentStatus,
        paymentStatus: "SUDAH_BAYAR",
      },
      data: {
        status: nextStatus,
        ...(nextStatus === "SELESAI" ? { completedAt: new Date() } : {}),
      },
    });

    if (result.count === 0) {
      const order = await prisma.order.findUnique({
        where: { id: orderId },
        select: { status: true, paymentStatus: true },
      });
      throw new UserError(
        order?.status === currentStatus && order.paymentStatus === "BELUM_BAYAR"
          ? "Pesanan belum dibayar. Terima pembayaran dulu sebelum diproses."
          : "Status pesanan sudah berubah. Muat ulang halaman.",
      );
    }

    revalidatePath("/dashboard", "layout");
  });
}

export async function markOrderPaid(orderId: string, payment: PaymentInput) {
  return runAction(async () => {
    const session = await requireUser();
    await payOrder(orderId, payment, session.user.name ?? "Kasir");
    revalidatePath("/dashboard", "layout");
  });
}

export async function cancelOrder(orderId: string, reason: string) {
  return runAction(async () => {
    const session = await requireUser();
    await voidOrder(orderId, reason, session.user.role === "OWNER");
    revalidatePath("/dashboard", "layout");
  });
}
