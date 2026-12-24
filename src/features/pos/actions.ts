"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { runAction, UserError } from "@/lib/action-result";
import { requireUser } from "@/features/auth/guards";
import {
  placeOrder,
  type NewOrderLine,
  type PaymentInput,
} from "@/features/orders/order-service";
import { expectedCash, lockOpenShift } from "@/features/pos/shift-service";
import { Prisma } from "@/lib/generated/prisma/client";

const MAX_CASH = 1_000_000_000;

function parseCash(value: number) {
  const amount = Number(value);
  if (!Number.isInteger(amount) || amount < 0 || amount > MAX_CASH) {
    throw new UserError("Jumlah uang tidak valid.");
  }
  return amount;
}

export async function createPosOrder(input: {
  /** Null for takeaway. */
  tableId: number | null;
  customerName: string;
  note: string;
  lines: NewOrderLine[];
  payment: PaymentInput;
  clientRequestId: string;
}) {
  return runAction(async () => {
    const session = await requireUser();

    if (input.tableId !== null) {
      const table = await prisma.table.findUnique({
        where: { id: Number(input.tableId) },
        select: { isActive: true },
      });
      if (!table?.isActive) throw new UserError("Meja tidak ditemukan.");
    }

    const order = await placeOrder({
      source: "KASIR",
      tableId: input.tableId,
      customerName: input.customerName,
      note: input.note,
      lines: input.lines,
      clientRequestId: input.clientRequestId,
      intendedMethod: input.payment.method,
      payment: {
        input: input.payment,
        cashierName: session.user.name ?? "Kasir",
      },
    });

    revalidatePath("/dashboard", "layout");
    return order;
  });
}

export async function openShift(openingCash: number) {
  return runAction(async () => {
    const session = await requireUser();

    try {
      await prisma.cashShift.create({
        data: {
          openingCash: parseCash(openingCash),
          openedByName: session.user.name ?? "Kasir",
        },
      });
    } catch (error) {
      // The partial unique index allows a single open drawer.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new UserError("Kas sudah dibuka oleh kasir lain.");
      }
      throw error;
    }

    revalidatePath("/dashboard/kasir");
  });
}

export async function closeShift(countedCash: number, note: string) {
  return runAction(async () => {
    const session = await requireUser();
    const counted = parseCash(countedCash);

    const difference = await prisma.$transaction(async (tx) => {
      const shift = await lockOpenShift(tx);
      if (!shift) throw new UserError("Kas sudah ditutup.");

      const { expected } = await expectedCash(tx, shift);
      await tx.cashShift.update({
        where: { id: shift.id },
        data: {
          closedAt: new Date(),
          closedByName: session.user.name ?? "Kasir",
          expectedCash: expected,
          countedCash: counted,
          note: String(note ?? "").trim().slice(0, 200) || null,
        },
      });
      return counted - expected;
    });

    revalidatePath("/dashboard/kasir");
    revalidatePath("/dashboard/transaksi");
    return { difference };
  });
}
