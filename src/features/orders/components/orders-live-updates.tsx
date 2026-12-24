"use client";

import { useOrderAlerts } from "@/features/orders/components/order-alerts";

/** A stale board looks identical to a quiet one, so say which it is. */
export function OrdersLiveUpdates() {
  const { isLive } = useOrderAlerts();

  return (
    <span className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
      <span
        className={`size-2 rounded-full ${isLive ? "bg-emerald-500" : "bg-amber-500"}`}
      />
      {isLive ? "Terhubung langsung" : "Koneksi terputus, mencoba lagi"}
    </span>
  );
}
