"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { BellRingIcon, Volume2Icon, VolumeXIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  isAudioReady,
  playOrderBell,
  subscribeAudio,
  unlockAudio,
} from "@/features/orders/audio";
import type { PendingOrder, PendingOrders } from "@/features/orders/pending-order";
import { formatRupiah, placeLabel } from "@/lib/utils";

const SEEN_KEY = "latencoffee.seen-orders";
/** One bell per new order, then at most these reminders if nobody reacts.
 *  Staff mute a bell that nags, and a muted bell loses orders. */
const REMINDERS_MS = [60_000, 180_000];
/** Orders arriving together share one bell. */
const MIN_BELL_GAP_MS = 10_000;
/** How often to ask for new orders. Asking keeps no connection open, which
 *  Cloudflare would never release; an order shows up within this time. */
const POLL_MS = 3_000;
const MAX_VISIBLE = 3;

/** Pages whose server-rendered content depends on orders. */
const LIVE_PAGES = [
  "/dashboard",
  "/dashboard/orders",
  "/dashboard/kasir",
  "/dashboard/transaksi",
];

type Alerts = { pendingCount: number; isLive: boolean };
const AlertsContext = createContext<Alerts>({ pendingCount: 0, isLive: false });

export function useOrderAlerts() {
  return useContext(AlertsContext);
}

function readSeen(): ReadonlySet<string> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    return new Set(Array.isArray(stored) ? stored.map(String) : []);
  } catch {
    return new Set();
  }
}

/** Browsers slow a hidden page's own timers to one a minute, which would delay
 *  orders while the dashboard is minimised. A worker's timer keeps its pace. */
function startTicking(onTick: () => void) {
  try {
    const worker = new Worker("/ticker.js");
    worker.onmessage = onTick;
    worker.postMessage(POLL_MS);
    return () => worker.terminate();
  } catch {
    const id = setInterval(onTick, POLL_MS);
    return () => clearInterval(id);
  }
}

async function showSystemNotification(orders: PendingOrder[]) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const [first] = orders;
  const title =
    orders.length === 1
      ? `Pesanan baru, ${placeLabel(first.tableId)}`
      : `${orders.length} pesanan baru`;
  const options = {
    body: orders.map((o) => `#${o.queueNumber}: ${o.summary}`).join("\n"),
    tag: "order-alert",
    renotify: true,
    requireInteraction: true,
  };
  try {
    const worker = await navigator.serviceWorker?.getRegistration();
    if (worker) await worker.showNotification(title, options);
    else new Notification(title, options);
  } catch {
    // Unsupported here; the bell and the panel still announce the order.
  }
}

/**
 * Announces customer orders on every dashboard page.
 *
 * The bell rings once per order; the panel stays until somebody acknowledges it
 * here or starts working on the order from any device. That state is derived from the server's list of
 * pending orders, so a reload or a dropped connection cannot swallow an order.
 */
export function OrderAlerts({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, setPending] = useState<PendingOrder[]>([]);
  const [isLive, setIsLive] = useState(false);
  const [seen, setSeen] = useState<ReadonlySet<string>>(() =>
    typeof window === "undefined" ? new Set() : readSeen(),
  );
  const latestRequest = useRef(0);
  const isLoading = useRef(false);
  const lastBody = useRef("");
  const lastVersion = useRef<string | null>(null);
  const notified = useRef(new Set<string>());
  const lastBellAt = useRef(0);
  const reminders = useRef<ReturnType<typeof setTimeout>[]>([]);

  const refreshPage = useRef(() => {});
  useEffect(() => {
    refreshPage.current = () => {
      if (LIVE_PAGES.includes(pathname)) router.refresh();
    };
  }, [pathname, router]);

  const loadPending = useCallback(async () => {
    const request = ++latestRequest.current;
    isLoading.current = true;
    try {
      const response = await fetch("/api/orders/pending", {
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error(`Status ${response.status}`);
      const body = await response.text();
      // A slower, older answer must not overwrite a newer one.
      if (request !== latestRequest.current) return;
      setIsLive(true);
      if (body === lastBody.current) return;
      lastBody.current = body;

      const { version, orders } = JSON.parse(body) as PendingOrders;
      setPending(orders);
      // Any order changed, also one that is no longer pending.
      if (version !== lastVersion.current) {
        lastVersion.current = version;
        refreshPage.current();
      }
    } catch {
      // Offline or signed out; the next poll tries again.
      if (request === latestRequest.current) setIsLive(false);
    } finally {
      if (request === latestRequest.current) isLoading.current = false;
    }
  }, []);

  useEffect(() => {
    const tick = () => {
      if (!isLoading.current) void loadPending();
    };
    const stopTicking = startTicking(tick);
    const first = setTimeout(tick);
    // Phones freeze background tabs; catch up the moment staff come back.
    const onVisible = () => {
      if (document.visibilityState === "visible") void loadPending();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopTicking();
      clearTimeout(first);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [loadPending]);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    // Any first tap anywhere enables the bell.
    window.addEventListener("pointerdown", unlockAudio);
    window.addEventListener("keydown", unlockAudio);
    // Acknowledging in one tab silences the others.
    const onStorage = (event: StorageEvent) => {
      if (event.key === SEEN_KEY) setSeen(readSeen());
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const alerts = useMemo(
    () => pending.filter((order) => order.fromCustomer && !seen.has(order.id)),
    [pending, seen],
  );
  const alertCount = alerts.length;

  useEffect(() => {
    const fresh = alerts.filter((order) => !notified.current.has(order.id));
    if (fresh.length === 0) return;
    for (const order of fresh) notified.current.add(order.id);
    if (Date.now() - lastBellAt.current >= MIN_BELL_GAP_MS) {
      lastBellAt.current = Date.now();
      playOrderBell();
    }
    // Counted from the newest order, so a busy hour does not stack reminders.
    reminders.current.forEach(clearTimeout);
    reminders.current = REMINDERS_MS.map((delay) =>
      setTimeout(() => {
        lastBellAt.current = Date.now();
        playOrderBell();
      }, delay),
    );
    if (navigator.userActivation?.hasBeenActive) {
      navigator.vibrate?.([200, 100, 200]);
    }
    if (document.hidden) void showSystemNotification(fresh);
  }, [alerts]);

  useEffect(() => {
    if (alertCount === 0) return;
    const title = document.title;
    document.title = `(${alertCount}) Pesanan baru!`;
    return () => {
      document.title = title;
    };
  }, [alertCount]);

  const isQuiet = alertCount === 0;
  useEffect(() => {
    if (isQuiet) return;
    return () => reminders.current.forEach(clearTimeout);
  }, [isQuiet]);

  function acknowledge() {
    // Only still-pending ids are worth remembering, which keeps this small.
    const next = new Set(pending.map((order) => order.id));
    setSeen(next);
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify([...next]));
    } catch {
      // Storage blocked: acknowledged for this page view only.
    }
  }

  const context = useMemo(
    () => ({ pendingCount: pending.length, isLive }),
    [pending.length, isLive],
  );

  return (
    <AlertsContext.Provider value={context}>
      {children}

      {alertCount > 0 && (
        <div
          role="alert"
          className="fixed inset-x-3 top-16 z-[60] mx-auto max-w-md rounded-2xl border-2 border-laten-mustard bg-card p-4 shadow-2xl print:hidden sm:top-auto sm:right-auto sm:bottom-20 sm:left-6 sm:w-96 lg:bottom-6"
        >
          <p className="flex items-center gap-2 font-display text-2xl">
            <BellRingIcon className="size-5 text-laten-red" />
            {alertCount === 1 ? "Pesanan baru" : `${alertCount} pesanan baru`}
          </p>

          <ul className="mt-3 space-y-2">
            {alerts.slice(0, MAX_VISIBLE).map((order) => (
              <li
                key={order.id}
                className="rounded-xl bg-amber-50 px-3 py-2 dark:bg-amber-950/40"
              >
                <p className="flex items-baseline justify-between gap-2">
                  <span className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
                    {placeLabel(order.tableId)}
                    <span className="ml-2 text-sm font-medium text-zinc-500">
                      #{order.queueNumber}
                    </span>
                  </span>
                  <span className="text-sm font-semibold tabular-nums">
                    {formatRupiah(order.totalAmount)}
                  </span>
                </p>
                <p className="line-clamp-2 text-sm text-zinc-700 dark:text-zinc-300">
                  {order.summary}
                </p>
              </li>
            ))}
          </ul>
          {alertCount > MAX_VISIBLE && (
            <p className="mt-2 text-sm text-zinc-500">
              dan {alertCount - MAX_VISIBLE} pesanan lainnya
            </p>
          )}

          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button variant="outline" className="h-11" onClick={acknowledge}>
              Tutup
            </Button>
            <Button
              className="h-11"
              onClick={() => {
                acknowledge();
                router.push("/dashboard/orders");
              }}
            >
              Lihat pesanan
            </Button>
          </div>
        </div>
      )}
    </AlertsContext.Provider>
  );
}

const noPermission = () => "unsupported" as const;
function readPermission() {
  return "Notification" in window ? Notification.permission : "unsupported";
}

/** Header control: says honestly whether the bell can be heard. */
export function AlertSoundButton() {
  const ready = useSyncExternalStore(subscribeAudio, isAudioReady, () => false);
  const permission = useSyncExternalStore(
    subscribeAudio,
    readPermission,
    noPermission,
  );
  // Granting permission fires no event; re-rendering re-reads it.
  const [, rerender] = useState(0);
  const needsAttention = !ready || permission === "default";

  return (
    <Button
      variant="outline"
      className={
        needsAttention
          ? "h-9 border-transparent bg-laten-mustard text-zinc-900 hover:bg-laten-mustard/90 hover:text-zinc-900"
          : "h-9 border-laten-cream/35 bg-transparent text-laten-cream hover:bg-laten-cream/10 hover:text-laten-cream"
      }
      title="Aktifkan notifikasi dan tes bunyi bel"
      onClick={async () => {
        unlockAudio();
        if (permission === "default") {
          await Notification.requestPermission().catch(() => {});
          rerender((count) => count + 1);
        }
        // Resuming takes a moment on the very first tap.
        setTimeout(playOrderBell, 150);
      }}
    >
      {ready ? <Volume2Icon /> : <VolumeXIcon />}
      <span className="hidden sm:inline">
        {needsAttention ? "Aktifkan notifikasi" : "Tes bel"}
      </span>
      <span className="sr-only sm:hidden">
        {needsAttention ? "Aktifkan notifikasi" : "Tes bel"}
      </span>
    </Button>
  );
}
