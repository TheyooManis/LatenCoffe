"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2Icon,
  CoffeeIcon,
  PrinterIcon,
  SearchIcon,
  ShoppingBagIcon,
} from "lucide-react";
import { MenuImage } from "@/components/menu-image";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  cartTotals,
  resolveCartEntries,
  searchCatalog,
  toOrderLines,
} from "@/features/catalog/cart-entries";
import { ItemDialog } from "@/features/catalog/components/item-dialog";
import { QuantityStepper } from "@/features/catalog/components/quantity-stepper";
import type { CartEntry, MenuCategory, MenuItemView } from "@/features/catalog/types";
import { useCart } from "@/features/catalog/use-cart";
import type { PaymentInput, PlacedOrder } from "@/features/orders/order-service";
import { createPosOrder } from "@/features/pos/actions";
import { PaymentForm } from "@/features/pos/components/payment-form";
import { PlacePicker, TAKEAWAY } from "@/features/pos/components/place-picker";
import { useRequestId } from "@/hooks/use-request-id";
import { useServerActionToast } from "@/hooks/use-server-action-toast";
import { cn, formatRupiah, placeLabel } from "@/lib/utils";

export function PosTerminal({
  categories,
  tableIds,
  qrisImageUrl,
  hasOpenShift,
}: {
  categories: MenuCategory[];
  tableIds: number[];
  qrisImageUrl: string | null;
  hasOpenShift: boolean;
}) {
  const { lines, upsertLine, clear } = useCart("pos");
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [editing, setEditing] = useState<{
    item: MenuItemView;
    entry: CartEntry | null;
  } | null>(null);
  const [table, setTable] = useState<number | null>(TAKEAWAY);
  const [customerName, setCustomerName] = useState("");
  const [note, setNote] = useState("");
  const [isPaying, setIsPaying] = useState(false);
  const [completed, setCompleted] = useState<PlacedOrder | null>(null);
  const { isPending, run } = useServerActionToast();
  const requestId = useRequestId();
  const cartRef = useRef<HTMLElement>(null);
  const [cartInView, setCartInView] = useState(false);

  useEffect(() => {
    if (!cartRef.current) return;
    // The bottom strip is where the shortcut to the cart itself would cover it.
    const observer = new IntersectionObserver(
      ([cart]) => setCartInView(cart.isIntersecting),
      { rootMargin: "0px 0px -140px" },
    );
    observer.observe(cartRef.current);
    return () => observer.disconnect();
  }, []);

  const entries = useMemo(
    () => resolveCartEntries(lines, categories),
    [lines, categories],
  );
  const { quantity: totalQuantity, amount: totalAmount } = cartTotals(entries);
  const quantityByItem = new Map<string, number>();
  for (const { item, quantity } of entries) {
    quantityByItem.set(item.id, (quantityByItem.get(item.id) ?? 0) + quantity);
  }
  const items = searchCatalog(
    categories.filter((c) => categoryId === null || c.id === categoryId),
    query,
  ).flatMap((category) => category.items);

  function pick(item: MenuItemView) {
    if (item.optionGroups.length > 0) {
      setEditing({ item, entry: null });
      return;
    }
    upsertLine({ menuItemId: item.id, optionIds: [], quantity: 1, note: null });
  }

  function handlePayment(payment: PaymentInput) {
    const order = {
      tableId: table,
      customerName,
      note,
      lines: toOrderLines(entries),
      payment,
    };
    run(
      () => createPosOrder({ ...order, clientRequestId: requestId.idFor(order) }),
      {
        errorMessage:
          "Koneksi terputus. Tekan tombolnya lagi, pesanan tidak akan dobel.",
        onSuccess: (placed) => {
          requestId.reset();
          clear();
          setTable(TAKEAWAY);
          setCustomerName("");
          setNote("");
          setIsPaying(false);
          setCompleted(placed);
        },
      },
    );
  }

  return (
    <div className="gap-4 md:grid md:grid-cols-[1fr_300px] md:items-start lg:gap-6 lg:grid-cols-[1fr_360px]">
      <section aria-label="Menu" className="min-w-0">
        {/* Stays in reach while scrolling, except on a phone held sideways. */}
        <div className="sticky top-14 z-20 -mx-4 space-y-3 bg-background px-4 py-3 md:mx-0 md:-mt-3 md:px-0 [@media(max-height:500px)]:static">
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-3.5 left-3 size-4 text-muted-foreground" />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari menu"
              aria-label="Cari menu"
              className="h-11 bg-card pl-9"
            />
          </div>

          <div className="flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {[{ id: null, name: "Semua" }, ...categories].map((category) => (
              <button
                key={category.id ?? "all"}
                type="button"
                aria-pressed={categoryId === category.id}
                onClick={() => setCategoryId(category.id)}
                className={cn(
                  "h-10 shrink-0 rounded-full border px-4 text-sm font-medium",
                  categoryId === category.id
                    ? "border-transparent bg-primary text-primary-foreground"
                    : "border-border bg-card hover:bg-muted",
                )}
              >
                {category.name}
              </button>
            ))}
          </div>
        </div>

        {items.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            {categories.length === 0
              ? "Belum ada menu yang tersedia."
              : "Tidak ada menu yang cocok."}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {items.map((item) => {
              const quantity = quantityByItem.get(item.id) ?? 0;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => pick(item)}
                  className={cn(
                    "flex min-h-20 overflow-hidden rounded-xl border bg-card text-left transition-colors hover:border-primary active:bg-muted",
                    quantity > 0 ? "border-primary ring-1 ring-primary" : "border-border",
                  )}
                >
                  <span className="relative w-14 shrink-0 bg-muted lg:w-20">
                    {item.imageUrl ? (
                      <MenuImage src={item.imageUrl} sizes="64px" />
                    ) : (
                      <span className="flex size-full items-center justify-center">
                        <CoffeeIcon className="size-5 text-zinc-400" />
                      </span>
                    )}
                    {quantity > 0 && (
                      <span className="absolute top-1.5 left-1.5 flex h-7 min-w-7 items-center justify-center rounded-full bg-laten-mustard px-1.5 text-sm font-bold text-zinc-900 tabular-nums">
                        {quantity}
                      </span>
                    )}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col justify-between gap-1.5 p-2 lg:p-3">
                    <span className="text-sm leading-snug font-semibold break-words">
                      {item.name}
                    </span>
                    <span className="text-sm text-muted-foreground tabular-nums">
                      {formatRupiah(item.price)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Only the list scrolls: the total and the pay button never leave the screen. */}
      <section
        ref={cartRef}
        aria-label="Pesanan"
        className="mt-6 flex scroll-mt-20 flex-col overflow-hidden rounded-xl border border-border bg-card md:sticky md:top-20 md:mt-0 md:max-h-[calc(100dvh-15.5rem)] lg:max-h-[calc(100dvh-11.5rem)] [@media(max-height:500px)]:static [@media(max-height:500px)]:max-h-none"
      >
        <div className="flex h-14 shrink-0 items-center justify-between gap-2 px-4">
          <h2 className="font-display text-2xl">Pesanan</h2>
          {entries.length > 0 && (
            <Button variant="ghost" className="-mr-2 h-10 text-muted-foreground" onClick={clear}>
              Kosongkan
            </Button>
          )}
        </div>

        <div className="shrink-0 space-y-2 px-4 pb-4">
          <PlacePicker tableIds={tableIds} value={table} onChange={setTable} />
          <Input
            id="pos-name"
            value={customerName}
            maxLength={40}
            autoComplete="off"
            placeholder="Nama pelanggan (opsional)"
            aria-label="Nama pelanggan (opsional)"
            onChange={(event) => setCustomerName(event.target.value)}
            className="h-11"
          />
        </div>

        {entries.length === 0 ? (
          <div className="border-t border-border px-4 py-10 text-center text-sm text-muted-foreground">
            <ShoppingBagIcon className="mx-auto mb-2 size-7 text-zinc-400" />
            Ketuk menu untuk menambahkannya ke pesanan.
          </div>
        ) : (
          <>
            <ul className="min-h-24 flex-1 divide-y divide-border overflow-y-auto border-t border-border px-4">
              {entries.map((entry) => (
                <li key={entry.key} className="flex items-start justify-between gap-2 py-3">
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => setEditing({ item: entry.item, entry })}
                  >
                    <span className="block text-sm font-semibold">{entry.item.name}</span>
                    {entry.options.length > 0 && (
                      <span className="block text-xs text-muted-foreground">
                        {entry.options.map((option) => option.name).join(", ")}
                      </span>
                    )}
                    {entry.note && (
                      <span className="block text-xs text-amber-800 dark:text-amber-300">
                        {entry.note}
                      </span>
                    )}
                    <span className="text-sm tabular-nums">
                      {formatRupiah(entry.unitPrice * entry.quantity)}
                    </span>
                  </button>
                  <QuantityStepper
                    quantity={entry.quantity}
                    removable
                    onChange={(quantity) =>
                      upsertLine({
                        replaceKey: entry.key,
                        menuItemId: entry.item.id,
                        optionIds: entry.options.map((option) => option.id),
                        quantity,
                        note: entry.note,
                      })
                    }
                  />
                </li>
              ))}
            </ul>

            <div className="shrink-0 space-y-3 border-t border-border p-4">
              <Input
                value={note}
                maxLength={200}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Catatan pesanan (opsional)"
                aria-label="Catatan pesanan"
                className="h-11"
              />
              <Button
                className="h-14 w-full justify-between rounded-xl px-4 text-base"
                onClick={() => setIsPaying(true)}
              >
                <span>Bayar {totalQuantity} item</span>
                <span className="text-xl font-bold tabular-nums">
                  {formatRupiah(totalAmount)}
                </span>
              </Button>
            </div>
          </>
        )}
      </section>

      {/* On phones the cart sits below the menu, so keep the way there in reach. */}
      {totalQuantity > 0 && !cartInView && (
        <Button
          className="fixed inset-x-4 bottom-20 z-30 h-12 justify-between px-4 text-base shadow-lg md:hidden"
          onClick={() => cartRef.current?.scrollIntoView({ behavior: "smooth" })}
        >
          <span>{totalQuantity} item</span>
          <span className="tabular-nums">{formatRupiah(totalAmount)}</span>
        </Button>
      )}

      <ItemDialog
        compact
        item={editing?.item ?? null}
        line={
          editing?.entry
            ? {
                menuItemId: editing.item.id,
                optionIds: editing.entry.options.map((option) => option.id),
                quantity: editing.entry.quantity,
                note: editing.entry.note,
              }
            : null
        }
        onClose={() => setEditing(null)}
        onSubmit={(optionIds, quantity, itemNote) => {
          if (editing) {
            upsertLine({
              replaceKey: editing.entry?.key,
              menuItemId: editing.item.id,
              optionIds,
              quantity,
              note: itemNote,
            });
          }
          setEditing(null);
        }}
      />

      <Dialog open={isPaying} onOpenChange={setIsPaying}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Pembayaran</DialogTitle>
            <DialogDescription>
              {placeLabel(table)}, {totalQuantity} item
            </DialogDescription>
          </DialogHeader>
          <PaymentForm
            total={totalAmount}
            methods={["TUNAI", "QRIS"]}
            initialMethod={hasOpenShift ? "TUNAI" : "QRIS"}
            qrisImageUrl={qrisImageUrl}
            isPending={isPending}
            onSubmit={handlePayment}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={completed !== null} onOpenChange={(open) => !open && setCompleted(null)}>
        <DialogContent>
          {completed && (
            <div className="space-y-4 text-center">
              <CheckCircle2Icon className="mx-auto size-10 text-emerald-600" />
              <DialogTitle className="text-lg">
                Antrian #{completed.queueNumber} tersimpan
              </DialogTitle>
              {completed.cashReceived !== null && (
                <div className="rounded-xl bg-muted py-4">
                  <p className="text-sm text-muted-foreground">Kembalian</p>
                  <p className="text-4xl font-bold tabular-nums">
                    {formatRupiah(completed.cashReceived - completed.totalAmount)}
                  </p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  className="h-11"
                  nativeButton={false}
                  render={<Link href={`/dashboard/struk/${completed.id}`} />}
                >
                  <PrinterIcon />
                  Cetak struk
                </Button>
                <Button className="h-11" onClick={() => setCompleted(null)}>
                  Pesanan baru
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
