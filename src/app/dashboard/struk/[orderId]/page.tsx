import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/features/auth/guards";
import { PrintButton } from "@/features/pos/components/print-button";
import { getStoreSettings } from "@/features/settings/queries";
import { prisma } from "@/lib/prisma";
import {
  formatDateTime,
  formatRupiah,
  PAYMENT_METHOD_LABEL,
  placeLabel,
} from "@/lib/utils";

export const metadata: Metadata = { title: "Struk | Laten Coffee Shop" };
export const dynamic = "force-dynamic";

export default async function ReceiptPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  await requireUser();
  const { orderId } = await params;

  const [order, settings] = await Promise.all([
    prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: { orderBy: { nameSnapshot: "asc" }, include: { options: true } },
      },
    }),
    getStoreSettings(),
  ]);
  if (!order) notFound();

  const isPaid = order.paymentStatus === "SUDAH_BAYAR";

  return (
    <div className="space-y-6">
      {/* 58 mm thermal paper prints about 48 mm wide; let the printer's own
          width decide the rest. */}
      <style>{"@media print { @page { margin: 3mm } }"}</style>

      <div className="flex justify-center print:hidden">
        <PrintButton />
      </div>

      <article className="mx-auto w-72 bg-white p-4 font-mono text-xs leading-relaxed text-black shadow-md print:w-full print:max-w-[74mm] print:p-0 print:shadow-none">
        <header className="text-center">
          <h1 className="text-sm font-bold">LATEN COFFEE SHOP</h1>
          {settings.address && <p>{settings.address}</p>}
        </header>

        <div className="my-2 border-y border-dashed border-black py-2">
          <p className="text-center text-lg font-bold">Antrian #{order.queueNumber}</p>
          <p>{formatDateTime(order.createdAt)}</p>
          <p>
            {placeLabel(order.tableId)}
            {order.customerName && `, ${order.customerName}`}
          </p>
          {order.cashierName && <p>Kasir: {order.cashierName}</p>}
        </div>

        {order.status === "DIBATALKAN" && (
          <p className="my-2 text-center text-sm font-bold">*** DIBATALKAN ***</p>
        )}

        <ul className="space-y-1.5">
          {order.items.map((item) => {
            const unitPrice =
              item.priceSnapshot +
              item.options.reduce((sum, o) => sum + o.priceDeltaSnapshot, 0);
            return (
              <li key={item.id}>
                <p>{item.nameSnapshot}</p>
                {item.options.length > 0 && (
                  <p className="pl-2">
                    {item.options.map((o) => o.nameSnapshot).join(", ")}
                  </p>
                )}
                <p className="flex justify-between">
                  <span>
                    {item.quantity} x {formatRupiah(unitPrice)}
                  </span>
                  <span>{formatRupiah(unitPrice * item.quantity)}</span>
                </p>
              </li>
            );
          })}
        </ul>

        <dl className="mt-2 grid grid-cols-[1fr_auto] border-t border-dashed border-black pt-2">
          <dt className="font-bold">TOTAL</dt>
          <dd className="text-right font-bold">{formatRupiah(order.totalAmount)}</dd>
          <dt>{isPaid ? PAYMENT_METHOD_LABEL[order.paymentMethod] : "BELUM DIBAYAR"}</dt>
          <dd className="text-right">
            {isPaid && formatRupiah(order.cashReceived ?? order.totalAmount)}
          </dd>
          {order.cashReceived !== null && (
            <>
              <dt>Kembalian</dt>
              <dd className="text-right">
                {formatRupiah(order.cashReceived - order.totalAmount)}
              </dd>
            </>
          )}
        </dl>

        <p className="mt-3 text-center">{settings.receiptFooter ?? "Terima kasih"}</p>
      </article>
    </div>
  );
}
