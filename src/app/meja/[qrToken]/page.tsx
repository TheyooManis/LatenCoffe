import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRightIcon } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { MenuBrowser } from "@/features/catalog/components/menu-browser";
import { getCatalog } from "@/features/catalog/queries";

// The owner flips availability from the dashboard; a cached menu would let
// customers order what the bar just ran out of.
export const dynamic = "force-dynamic";

export default async function TableMenuPage({
  params,
}: {
  params: Promise<{ qrToken: string }>;
}) {
  const { qrToken } = await params;

  // The URL carries the token, never the table number, so nobody can order for
  // another table by editing the address bar.
  const table = await prisma.table.findUnique({
    where: { qrToken },
    select: { id: true, isActive: true },
  });
  if (!table?.isActive) notFound();

  const [menu, activeOrders] = await Promise.all([
    getCatalog(),
    prisma.order.findMany({
      where: { tableId: table.id, status: { in: ["DITERIMA", "DIPROSES"] } },
      orderBy: { createdAt: "desc" },
      select: { id: true, queueNumber: true, status: true },
    }),
  ]);

  return (
    <>
      {activeOrders.length > 0 && (
        <div className="bg-laten-mustard px-4 py-1.5 full-bleed [--bleed:var(--color-laten-mustard)] lg:px-6">
          {activeOrders.map((order) => (
            <Link
              key={order.id}
              href={`/meja/${qrToken}/pesanan/${order.id}`}
              className="flex min-h-10 items-center justify-between text-sm text-zinc-900"
            >
              <span>
                Antrian #{order.queueNumber} &middot;{" "}
                {order.status === "DITERIMA" ? "Diterima" : "Sedang dibuat"}
              </span>
              <span className="flex items-center gap-0.5 font-semibold">
                Lihat
                <ChevronRightIcon className="size-4" />
              </span>
            </Link>
          ))}
        </div>
      )}

      <MenuBrowser tableToken={qrToken} tableId={table.id} categories={menu} />
    </>
  );
}
