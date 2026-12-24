import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireUser } from "@/features/auth/guards";
import { CancelOrderButton } from "@/features/orders/components/cancel-order-button";
import { SOLD } from "@/features/reports/sales-filter";
import { prisma } from "@/lib/prisma";
import {
  endOfWitaDay,
  formatClock,
  formatRupiah,
  parseWitaDay,
  PAYMENT_METHOD_LABEL,
  placeLabel,
  startOfTodayWita,
  witaDayKey,
} from "@/lib/utils";

export const metadata: Metadata = { title: "Transaksi | Laten Coffee Shop" };
export const dynamic = "force-dynamic";

const STATUS_LABEL = {
  DITERIMA: "Diterima",
  DIPROSES: "Diproses",
  SELESAI: "Selesai",
  DIBATALKAN: "Dibatalkan",
} as const;

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ tanggal?: string | string[] }>;
}) {
  const session = await requireUser();
  const isOwner = session.user.role === "OWNER";

  // Kasir see their working day; looking back through sales is for the owner.
  const { tanggal } = await searchParams;
  const requested = isOwner && typeof tanggal === "string" ? parseWitaDay(tanggal) : null;
  const start = requested ?? startOfTodayWita();
  const range = { gte: start, lt: endOfWitaDay(start) };

  const [orders, sales, shifts] = await Promise.all([
    prisma.order.findMany({
      where: { createdAt: range },
      orderBy: { createdAt: "desc" },
      include: {
        items: {
          orderBy: { nameSnapshot: "asc" },
          select: { quantity: true, nameSnapshot: true },
        },
      },
    }),
    // By payment time, exactly like the dashboard and the Excel report.
    prisma.order.groupBy({
      by: ["paymentMethod"],
      where: {
        ...SOLD,
        paidAt: range,
      },
      _sum: { totalAmount: true },
      _count: true,
    }),
    isOwner
      ? prisma.cashShift.findMany({
          where: { openedAt: range },
          orderBy: { openedAt: "desc" },
        })
      : [],
  ]);

  const total = sales.reduce((sum, row) => sum + (row._sum.totalAmount ?? 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-3xl">Transaksi</h1>
        {isOwner && (
          <form className="flex items-center gap-2">
            <Input
              type="date"
              name="tanggal"
              aria-label="Tanggal"
              defaultValue={witaDayKey(start)}
              key={witaDayKey(start)}
              max={witaDayKey(new Date())}
              className="h-10 bg-card"
            />
            <Button type="submit" variant="outline" className="h-10">
              Tampilkan
            </Button>
          </form>
        )}
      </div>

      <dl className="flex flex-wrap gap-x-10 gap-y-4 rounded-xl border border-border bg-card p-5">
        <div>
          <dt className="text-sm text-muted-foreground">Penjualan dibayar</dt>
          <dd className="text-2xl font-bold tabular-nums">{formatRupiah(total)}</dd>
        </div>
        {sales.map((row) => (
          <div key={row.paymentMethod}>
            <dt className="text-sm text-muted-foreground">
              {PAYMENT_METHOD_LABEL[row.paymentMethod]} ({row._count})
            </dt>
            <dd className="text-lg font-semibold tabular-nums">
              {formatRupiah(row._sum.totalAmount ?? 0)}
            </dd>
          </div>
        ))}
      </dl>

      {orders.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          Belum ada transaksi di tanggal ini.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {orders.map((order) => {
            const isPaid = order.paymentStatus === "SUDAH_BAYAR";
            const isCancelled = order.status === "DIBATALKAN";
            return (
              <li
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 md:grid md:grid-cols-[minmax(0,1fr)_11.5rem_6.5rem_9.5rem]"
              >
                <div className="min-w-0 flex-1 basis-60">
                  <p className="text-sm font-semibold">
                    #{order.queueNumber} {placeLabel(order.tableId)}
                    {order.customerName && ` (${order.customerName})`}
                    <span className="ml-2 font-normal text-muted-foreground">
                      {formatClock(order.createdAt)}
                    </span>
                  </p>
                  <p className="truncate text-sm text-muted-foreground">
                    {order.items
                      .map((item) => `${item.quantity}× ${item.nameSnapshot}`)
                      .join(", ")}
                  </p>
                  {order.cancelReason && (
                    <p className="text-sm text-red-700 dark:text-red-400">
                      Dibatalkan: {order.cancelReason}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={isCancelled ? "destructive" : "secondary"}>
                    {STATUS_LABEL[order.status]}
                  </Badge>
                  <Badge variant="outline">
                    {isPaid
                      ? PAYMENT_METHOD_LABEL[order.paymentMethod]
                      : "Belum bayar"}
                  </Badge>
                </div>
                <p
                  className={`w-28 text-right text-sm font-semibold tabular-nums ${
                    isCancelled ? "text-muted-foreground line-through" : ""
                  }`}
                >
                  {formatRupiah(order.totalAmount)}
                </p>
                <div className="flex items-center md:justify-end">
                  <Button
                    variant="ghost"
                    className="h-9"
                    nativeButton={false}
                    render={<Link href={`/dashboard/struk/${order.id}`} />}
                  >
                    Struk
                  </Button>
                  {!isCancelled && (isOwner || !isPaid) && (
                    <CancelOrderButton
                      orderId={order.id}
                      queueNumber={order.queueNumber}
                      isPaid={isPaid}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {shifts.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold">Buka dan tutup kas</h2>
          <ul className="divide-y divide-border rounded-xl border border-border bg-card text-sm">
            {shifts.map((shift) => {
              const difference = (shift.countedCash ?? 0) - (shift.expectedCash ?? 0);
              return (
                <li key={shift.id} className="space-y-1 px-4 py-3">
                  <p>
                    <span className="font-medium">
                      {formatClock(shift.openedAt)} sampai{" "}
                      {shift.closedAt ? formatClock(shift.closedAt) : "sekarang"}
                    </span>
                    , dibuka {shift.openedByName}
                    {shift.closedByName && `, ditutup ${shift.closedByName}`}
                  </p>
                  <p className="text-muted-foreground tabular-nums">
                    Modal {formatRupiah(shift.openingCash)}
                    {shift.closedAt &&
                      `, seharusnya ${formatRupiah(shift.expectedCash ?? 0)}, dihitung ${formatRupiah(shift.countedCash ?? 0)}`}
                  </p>
                  {shift.closedAt && (
                    <p
                      className={
                        difference === 0
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-red-700 dark:text-red-400"
                      }
                    >
                      {difference === 0
                        ? "Cocok"
                        : `${difference > 0 ? "Lebih" : "Kurang"} ${formatRupiah(Math.abs(difference))}`}
                      {shift.note && `. ${shift.note}`}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
