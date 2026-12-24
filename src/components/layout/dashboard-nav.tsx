"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardListIcon,
  LayoutDashboardIcon,
  QrCodeIcon,
  ReceiptTextIcon,
  SettingsIcon,
  ShoppingCartIcon,
  UtensilsCrossedIcon,
} from "lucide-react";
import { useOrderAlerts } from "@/features/orders/components/order-alerts";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Ringkasan", icon: LayoutDashboardIcon },
  { href: "/dashboard/kasir", label: "Kasir", icon: ShoppingCartIcon },
  { href: "/dashboard/orders", label: "Pesanan", icon: ClipboardListIcon },
  { href: "/dashboard/transaksi", label: "Transaksi", icon: ReceiptTextIcon },
  { href: "/dashboard/menu", label: "Menu", icon: UtensilsCrossedIcon },
];

/** Set-up pages, rarely opened mid-shift. They live in the user menu so the
 *  daily pages keep readable labels and thumb-sized targets. */
export const SETUP_NAV_ITEMS = [
  { href: "/dashboard/meja", label: "Meja & QR", icon: QrCodeIcon, ownerOnly: false },
  { href: "/dashboard/pengaturan", label: "Pengaturan", icon: SettingsIcon, ownerOnly: true },
];

function PendingBadge({ className }: { className?: string }) {
  const { pendingCount } = useOrderAlerts();
  if (pendingCount === 0) return null;
  return (
    <span
      className={cn(
        "flex h-5 min-w-5 items-center justify-center rounded-full bg-laten-red px-1 text-xs font-bold text-white tabular-nums",
        className,
      )}
    >
      {pendingCount}
      <span className="sr-only"> pesanan menunggu</span>
    </span>
  );
}

function useIsActive() {
  const pathname = usePathname();
  return (href: string) =>
    href === "/dashboard" ? pathname === href : pathname.startsWith(href);
}

export function TopNav() {
  const isActive = useIsActive();

  return (
      <nav className="hidden items-center gap-1 lg:flex">
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
              isActive(item.href)
                ? "bg-laten-cream text-laten-green"
                : "text-laten-cream/85 hover:bg-laten-cream/10 hover:text-laten-cream",
            )}
          >
            <item.icon className="size-4 shrink-0" />
            <span>{item.label}</span>
            {item.href === "/dashboard/orders" && <PendingBadge />}
          </Link>
        ))}
      </nav>
  );
}

/**
 * Phone and portrait-tablet navigation. Must be rendered outside the header: its backdrop blur
 * makes it the reference for `fixed`, which would pin this bar to the header.
 */
export function BottomNav() {
  const isActive = useIsActive();

  return (
      <nav
        aria-label="Navigasi utama"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 px-2 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] backdrop-blur-md print:hidden lg:hidden"
      >
        <div className="mx-auto flex max-w-2xl items-center justify-around">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex min-h-12 flex-1 flex-col items-center justify-center rounded-xl py-1 text-center",
                isActive(item.href)
                  ? "font-semibold text-primary"
                  : "font-medium text-muted-foreground",
              )}
            >
              <span
                className={cn(
                  "rounded-full px-3.5 py-0.5",
                  isActive(item.href) && "bg-laten-mustard text-zinc-900",
                )}
              >
                <item.icon className="size-5 shrink-0" />
              </span>
              <span className="mt-0.5 text-xs leading-tight">{item.label}</span>
              {item.href === "/dashboard/orders" && (
                <PendingBadge className="absolute top-0 left-1/2 ml-1.5" />
              )}
            </Link>
          ))}
        </div>
      </nav>
  );
}
