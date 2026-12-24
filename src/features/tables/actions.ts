"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { runAction, UserError } from "@/lib/action-result";
import { requireUser } from "@/features/auth/guards";

/**
 * Adds the next table number. Numbering is contiguous from 1 so it matches the
 * physical numbers on the tables.
 */
export async function createTable() {
  return runAction(async () => {
    await requireUser();

    const last = await prisma.table.findFirst({
      orderBy: { id: "desc" },
      select: { id: true },
    });

    await prisma.table.create({ data: { id: (last?.id ?? 0) + 1 } });
    revalidatePath("/dashboard/meja");
  });
}

export async function setTableActive(id: number, isActive: boolean) {
  return runAction(async () => {
    await requireUser();
    await prisma.table.update({ where: { id }, data: { isActive } });
    revalidatePath("/dashboard/meja");
  });
}

/**
 * Issues a fresh QR token, which instantly invalidates every printed sticker
 * for that table. For when a sticker is photographed and shared, or a table is
 * retired and its number reused.
 */
export async function regenerateTableToken(id: number) {
  return runAction(async () => {
    await requireUser();
    await prisma.table.update({ where: { id }, data: { qrToken: randomUUID() } });
    revalidatePath("/dashboard/meja");
  });
}

export async function deleteTable(id: number) {
  return runAction(async () => {
    await requireUser();

    // Orders reference the table, so a table that has ever been used cannot be
    // removed without losing history — deactivate it instead.
    const orderCount = await prisma.order.count({ where: { tableId: id } });
    if (orderCount > 0) {
      throw new UserError(
        "Meja ini sudah punya riwayat pesanan. Nonaktifkan saja agar laporan tetap utuh.",
      );
    }

    await prisma.table.delete({ where: { id } });
    revalidatePath("/dashboard/meja");
  });
}
