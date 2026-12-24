"use server";

import { prisma } from "@/lib/prisma";
import { runAction, UserError } from "@/lib/action-result";
import { placeOrder, type NewOrderLine } from "@/features/orders/order-service";
import type { PaymentMethod } from "@/lib/generated/prisma/enums";

export type NewOrderInput = {
  qrToken: string;
  lines: NewOrderLine[];
  note: string | null;
  paymentMethod: PaymentMethod;
  clientRequestId: string;
};

/**
 * Places a customer order for the table behind `qrToken`.
 *
 * This runs unauthenticated by design — customers never log in (see CLAUDE.md).
 * So everything that decides money or routing is re-derived from the database:
 * the browser only says *which* item, *which* options, and *how many*. Prices,
 * names, the table number, and the queue number all come from the server.
 */
export async function createOrder(input: NewOrderInput) {
  return runAction(async () => {
    const table = await prisma.table.findUnique({
      where: { qrToken: String(input?.qrToken ?? "") },
      select: { id: true, isActive: true },
    });
    if (!table?.isActive) {
      throw new UserError(
        "Meja tidak dikenal. Silakan scan ulang QR di meja Anda.",
      );
    }

    if (
      input.paymentMethod !== "QRIS" &&
      input.paymentMethod !== "VIRTUAL_ACCOUNT"
    ) {
      throw new UserError("Metode pembayaran belum dipilih.");
    }

    // The kasir board is force-dynamic and wakes on the Order NOTIFY trigger,
    // so there is nothing to revalidate here.
    const order = await placeOrder({
      source: "QR",
      tableId: table.id,
      lines: input.lines,
      note: input.note,
      customerName: null,
      clientRequestId: input.clientRequestId,
      intendedMethod: input.paymentMethod,
      payment: null,
    });
    return { orderId: order.id };
  });
}
