import { auth } from "@/features/auth/auth";
import { prisma } from "@/lib/prisma";
import type { PendingOrder, PendingOrders } from "@/features/orders/pending-order";

export const dynamic = "force-dynamic";

/** Orders from before this no longer trigger a page refresh when they change. */
const WATCHED_MS = 48 * 60 * 60 * 1000;

/** Orders nobody has started on yet — what the alert on every page is based on. */
export async function GET() {
  const session = await auth();
  if (!session?.user) return new Response("Unauthorized", { status: 401 });

  // Read first: a change in between then shows up as a newer version next time.
  const recent = await prisma.order.aggregate({
    where: { createdAt: { gte: new Date(Date.now() - WATCHED_MS) } },
    _max: { updatedAt: true },
    _count: true,
  });
  const orders = await prisma.order.findMany({
    where: { status: "DITERIMA" },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      queueNumber: true,
      tableId: true,
      source: true,
      totalAmount: true,
      paymentStatus: true,
      items: {
        orderBy: { nameSnapshot: "asc" },
        select: { nameSnapshot: true, quantity: true },
      },
    },
  });

  const pending = orders.map((order): PendingOrder => ({
    id: order.id,
    queueNumber: order.queueNumber,
    tableId: order.tableId,
    fromCustomer: order.source === "QR",
    totalAmount: order.totalAmount,
    isPaid: order.paymentStatus === "SUDAH_BAYAR",
    summary: order.items
      .map((item) => `${item.quantity}× ${item.nameSnapshot}`)
      .join(", "),
  }));

  const body: PendingOrders = {
    version: `${recent._count}:${recent._max.updatedAt?.getTime() ?? 0}`,
    orders: pending,
  };
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}
