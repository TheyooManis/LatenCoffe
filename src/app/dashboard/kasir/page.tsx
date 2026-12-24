import type { Metadata } from "next";
import { requireUser } from "@/features/auth/guards";
import { getCatalog } from "@/features/catalog/queries";
import { PosTerminal } from "@/features/pos/components/pos-terminal";
import { ShiftBar } from "@/features/pos/components/shift-bar";
import { getOpenShift } from "@/features/pos/shift-service";
import { getStoreSettings } from "@/features/settings/queries";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Kasir | Laten Coffee Shop" };
export const dynamic = "force-dynamic";

export default async function PosPage() {
  await requireUser();

  const [categories, tables, settings, shift] = await Promise.all([
    getCatalog(),
    prisma.table.findMany({
      where: { isActive: true },
      orderBy: { id: "asc" },
      select: { id: true },
    }),
    getStoreSettings(),
    getOpenShift(),
  ]);

  return (
    <div className="space-y-3 md:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h1 className="font-display text-3xl">Kasir</h1>
        <ShiftBar shift={shift} />
      </div>
      <PosTerminal
        categories={categories}
        tableIds={tables.map((table) => table.id)}
        qrisImageUrl={settings.qrisImageUrl}
        hasOpenShift={shift !== null}
      />
    </div>
  );
}
