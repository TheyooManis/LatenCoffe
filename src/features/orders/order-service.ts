import { prisma } from "@/lib/prisma";
import { UserError } from "@/lib/action-result";
import { startOfTodayWita } from "@/lib/utils";
import { lockOpenShift } from "@/features/pos/shift-service";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { OrderSource, PaymentMethod } from "@/lib/generated/prisma/enums";

const MAX_LINES = 30;
const MAX_QUANTITY = 20;
const MAX_OPTIONS_PER_LINE = 20;
const MAX_ORDER_NOTE = 200;
const MAX_ITEM_NOTE = 120;
const MAX_CUSTOMER_NAME = 40;
const MAX_CASH = 100_000_000;

/**
 * Fixed key for the transaction-scoped advisory lock that serialises queue
 * numbering. Any constant works as long as nothing else in the database uses
 * the same one.
 */
const QUEUE_LOCK_KEY = 728_101;

export type NewOrderLine = {
  menuItemId: string;
  optionIds: string[];
  quantity: number;
  note: string | null;
};

export type PaymentInput = {
  method: PaymentMethod;
  /** Cash handed over. Ignored for anything but TUNAI. */
  cashReceived: number | null;
};

function cleanText(value: unknown, maxLength: number) {
  return typeof value === "string"
    ? value.trim().slice(0, maxLength) || null
    : null;
}

function normaliseLines(lines: NewOrderLine[]): NewOrderLine[] {
  if (!Array.isArray(lines) || lines.length === 0) {
    throw new UserError("Keranjang masih kosong.");
  }
  if (lines.length > MAX_LINES) {
    throw new UserError("Terlalu banyak jenis item dalam satu pesanan.");
  }

  const byKey = new Map<string, NewOrderLine>();

  for (const line of lines) {
    const menuItemId = typeof line?.menuItemId === "string" ? line.menuItemId : "";
    const quantity = Number(line?.quantity);

    if (
      !menuItemId ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > MAX_QUANTITY
    ) {
      throw new UserError("Jumlah item tidak valid.");
    }

    const optionIds = Array.isArray(line.optionIds)
      ? [...new Set(line.optionIds.filter((id) => typeof id === "string" && id))].sort()
      : [];
    if (optionIds.length > MAX_OPTIONS_PER_LINE) {
      throw new UserError("Terlalu banyak pilihan pada satu item.");
    }

    // Same item with the same options must arrive as one line, or the barista
    // reads it as two separate cups.
    const key = [menuItemId, ...optionIds].join("|");
    if (byKey.has(key)) {
      throw new UserError("Keranjang tidak valid. Muat ulang halaman menu.");
    }

    byKey.set(key, {
      menuItemId,
      optionIds,
      quantity,
      note: cleanText(line.note, MAX_ITEM_NOTE),
    });
  }

  return [...byKey.values()];
}

/**
 * Turns ids and quantities into priced order rows using only the database, so
 * a tampered request can never choose its own price.
 */
async function priceLines(rawLines: NewOrderLine[]) {
  const lines = normaliseLines(rawLines);

  // Availability is checked at order time, not just at browse time — the bar
  // may have run out while the customer was still deciding.
  const menuItems = await prisma.menuItem.findMany({
    where: {
      id: { in: [...new Set(lines.map((line) => line.menuItemId))] },
      isAvailable: true,
    },
    select: {
      id: true,
      name: true,
      price: true,
      optionGroups: {
        select: {
          id: true,
          name: true,
          isRequired: true,
          maxSelect: true,
          options: {
            select: { id: true, name: true, priceDelta: true, isAvailable: true },
          },
        },
      },
    },
  });
  const availableById = new Map(menuItems.map((item) => [item.id, item]));

  const items = lines.map((line) => {
    const item = availableById.get(line.menuItemId);
    if (!item) {
      throw new UserError(
        "Ada item yang sudah habis. Muat ulang menu dan perbarui keranjang.",
      );
    }

    // Flatten this item's own options; anything outside that set is rejected,
    // so a crafted request cannot borrow a cheap option from another item.
    const optionLookup = new Map(
      item.optionGroups.flatMap((group) =>
        group.options.map((option) => [option.id, { group, option }] as const),
      ),
    );

    const selectedPerGroup = new Map<string, number>();
    const chosen = line.optionIds.map((optionId) => {
      const found = optionLookup.get(optionId);
      if (!found || !found.option.isAvailable) {
        throw new UserError(
          `Pilihan pada "${item.name}" sudah tidak tersedia. Perbarui keranjang.`,
        );
      }
      selectedPerGroup.set(
        found.group.id,
        (selectedPerGroup.get(found.group.id) ?? 0) + 1,
      );
      return {
        menuOptionId: found.option.id,
        groupNameSnapshot: found.group.name,
        nameSnapshot: found.option.name,
        priceDeltaSnapshot: found.option.priceDelta,
      };
    });

    for (const group of item.optionGroups) {
      const count = selectedPerGroup.get(group.id) ?? 0;
      if (group.isRequired && count === 0) {
        throw new UserError(`${group.name} pada "${item.name}" wajib dipilih.`);
      }
      if (count > group.maxSelect) {
        throw new UserError(
          `${group.name} pada "${item.name}" maksimal ${group.maxSelect} pilihan.`,
        );
      }
    }

    return {
      menuItemId: item.id,
      nameSnapshot: item.name,
      priceSnapshot: item.price,
      quantity: line.quantity,
      note: line.note,
      options: { create: chosen },
    };
  });

  const totalAmount = items.reduce(
    (sum, line) =>
      sum +
      (line.priceSnapshot +
        line.options.create.reduce(
          (delta, option) => delta + option.priceDeltaSnapshot,
          0,
        )) *
        line.quantity,
    0,
  );

  return { items, totalAmount };
}

/**
 * Columns that record a payment. Locks the open drawer for the rest of the
 * transaction, so a payment can never slip in while the drawer is being closed.
 */
async function paymentColumns(
  tx: Prisma.TransactionClient,
  totalAmount: number,
  payment: PaymentInput,
  cashierName: string,
) {
  if (!["TUNAI", "QRIS", "VIRTUAL_ACCOUNT"].includes(payment?.method)) {
    throw new UserError("Metode pembayaran belum dipilih.");
  }

  const shift = await lockOpenShift(tx);
  let cashReceived: number | null = null;

  if (payment.method === "TUNAI") {
    if (!shift) {
      throw new UserError("Kas belum dibuka. Buka kas dulu di halaman Kasir.");
    }
    cashReceived = Number(payment.cashReceived);
    if (!Number.isInteger(cashReceived) || cashReceived > MAX_CASH) {
      throw new UserError("Jumlah uang tunai tidak valid.");
    }
    if (cashReceived < totalAmount) {
      throw new UserError("Uang yang diterima kurang dari total.");
    }
  }

  return {
    paymentMethod: payment.method,
    paymentStatus: "SUDAH_BAYAR" as const,
    paidAt: new Date(),
    cashierName,
    cashReceived,
    shiftId: shift?.id ?? null,
  };
}

export type PlacedOrder = {
  id: string;
  queueNumber: number;
  totalAmount: number;
  cashReceived: number | null;
};

/** Creates an order from either entry point: the table QR or the POS. */
export async function placeOrder(input: {
  source: OrderSource;
  tableId: number | null;
  lines: NewOrderLine[];
  note: string | null;
  customerName: string | null;
  clientRequestId: string;
  /** The method the customer intends to use, when nothing is paid yet. */
  intendedMethod: PaymentMethod;
  /** Present when the kasir takes the money while entering the order. */
  payment: { input: PaymentInput; cashierName: string } | null;
}): Promise<PlacedOrder> {
  if (!/^[\w-]{16,64}$/.test(String(input.clientRequestId ?? ""))) {
    throw new UserError("Permintaan tidak valid. Muat ulang halaman.");
  }

  const select = {
    id: true,
    queueNumber: true,
    totalAmount: true,
    cashReceived: true,
  } as const;

  const findEarlier = (db: Prisma.TransactionClient) =>
    db.order.findFirst({
      where: {
        clientRequestId: input.clientRequestId,
        tableId: input.tableId,
        source: input.source,
      },
      select,
    });

  // A retry after a dropped connection: the first attempt did go through.
  // Checked before pricing, since an item may have sold out in between.
  const earlier = await findEarlier(prisma);
  if (earlier) return earlier;

  const { items, totalAmount } = await priceLines(input.lines);

  return prisma.$transaction(async (tx) => {
    // Two customers pressing "Pesan" in the same second must not both be told
    // "Antrian #7" — the barista would call one number for two tables. The lock
    // is transaction-scoped, so it releases on commit and is pooler-safe.
    //
    // $executeRaw, not $queryRaw: the function returns void, which the pg
    // driver adapter cannot decode as a result column.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${QUEUE_LOCK_KEY}::bigint)`;

    // Again under the lock, for two identical requests racing each other.
    const duplicate = await findEarlier(tx);
    if (duplicate) return duplicate;

    const lastToday = await tx.order.findFirst({
      where: { createdAt: { gte: startOfTodayWita() } },
      orderBy: { queueNumber: "desc" },
      select: { queueNumber: true },
    });

    return tx.order.create({
      data: {
        queueNumber: (lastToday?.queueNumber ?? 0) + 1,
        source: input.source,
        tableId: input.tableId,
        customerName: cleanText(input.customerName, MAX_CUSTOMER_NAME),
        note: cleanText(input.note, MAX_ORDER_NOTE),
        clientRequestId: input.clientRequestId,
        totalAmount,
        items: { create: items },
        paymentMethod: input.intendedMethod,
        ...(input.payment
          ? await paymentColumns(
              tx,
              totalAmount,
              input.payment.input,
              input.payment.cashierName,
            )
          : {}),
      },
      select,
    });
  });
}

/** Records payment for an order that was placed unpaid. */
export async function payOrder(
  orderId: string,
  payment: PaymentInput,
  cashierName: string,
) {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: String(orderId) },
      select: { totalAmount: true },
    });
    if (!order) throw new UserError("Pesanan tidak ditemukan.");

    const columns = await paymentColumns(
      tx,
      order.totalAmount,
      payment,
      cashierName,
    );

    // Guarded so two kasir confirming at once cannot count the money twice.
    const result = await tx.order.updateMany({
      where: {
        id: orderId,
        paymentStatus: "BELUM_BAYAR",
        status: { not: "DIBATALKAN" },
      },
      data: columns,
    });
    if (result.count === 0) {
      throw new UserError("Pesanan ini sudah dibayar atau dibatalkan.");
    }
  });
}

/** Cancels an order; for a paid one this is a refund, so only the owner may. */
export async function voidOrder(
  orderId: string,
  rawReason: string,
  isOwner: boolean,
) {
  const reason = cleanText(rawReason, 200);
  if (!reason) throw new UserError("Alasan pembatalan wajib diisi.");

  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: String(orderId) },
      select: { status: true, paymentStatus: true, paymentMethod: true },
    });
    if (!order) throw new UserError("Pesanan tidak ditemukan.");

    const isPaid = order.paymentStatus === "SUDAH_BAYAR";
    if (isPaid && !isOwner) {
      throw new UserError(
        "Pesanan yang sudah dibayar hanya bisa dibatalkan oleh owner.",
      );
    }

    // Cash goes back out of the drawer that is open now, which is not
    // necessarily the one it went into.
    let refundShiftId: string | null = null;
    if (isPaid && order.paymentMethod === "TUNAI") {
      const shift = await lockOpenShift(tx);
      if (!shift) {
        throw new UserError("Buka kas dulu untuk mengembalikan uang tunai.");
      }
      refundShiftId = shift.id;
    }

    // Matching on paymentStatus rejects the cancel if a kasir took the money
    // between the read above and this write.
    const result = await tx.order.updateMany({
      where: {
        id: orderId,
        paymentStatus: order.paymentStatus,
        status: { not: "DIBATALKAN" },
      },
      data: {
        status: "DIBATALKAN",
        cancelledAt: new Date(),
        cancelReason: reason,
        refundShiftId,
      },
    });
    if (result.count === 0) {
      throw new UserError("Status pesanan sudah berubah. Muat ulang halaman.");
    }
  });
}
