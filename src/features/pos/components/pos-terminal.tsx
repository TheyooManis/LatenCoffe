"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2Icon, PrinterIcon, SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { useRequestId } from "@/hooks/use-request-id";
import { useServerActionToast } from "@/hooks/use-server-action-toast";
import { cn, formatRupiah } from "@/lib/utils";

const TAKEAWAY = "";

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
  const [table, setTable] = useState(TAKEAWAY);
  const [customerName, setCustomerName] = useState("");
  const [note, setNote] = useState("");
  const [isPaying, setIsPaying] = useState(false);
  const [completed, setCompleted] = useState<PlacedOrder | null>(null);
  const { isPending, run } = useServerActionToast();
  const requestId = useRequestId();
  const cartRef = useRef<HTMLElement>(null);

  const entries = useMemo(
    () => resolveCartEntries(lines, categories),
    [lines, categories],
  );
  const { quantity: totalQuantity, amount: totalAmount } = cartTotals(entries);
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
      tableId: table === TAKEAWAY ? null : Number(table),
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
      <section className="min-w-0 space-y-4">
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

        <div className="flex gap-2 overflow-x-auto pb-1">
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

        {items.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            {categories.length === 0
              ? "Belum ada menu yang tersedia."
              : "Tidak ada menu yang cocok."}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => pick(item)}
                className="flex min-h-24 flex-col justify-between rounded-xl border border-border bg-card p-3 text-left hover:border-primary active:bg-muted"
              >
                <span className="text-sm leading-snug font-semibold">{item.name}</span>
                <span className="mt-2 text-sm text-muted-foreground tabular-nums">
                  {formatRupiah(item.price)}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section
        ref={cartRef}
        aria-label="Pesanan"
        className="mt-6 scroll-mt-20 space-y-4 rounded-xl border border-border bg-card p-4 md:sticky md:top-20 md:mt-0"
      >
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="pos-table">Untuk</Label>
            <select
              id="pos-table"
              value={table}
              onChange={(event) => setTable(event.target.value)}
              className="h-10 w-full rounded-lg border border-input bg-transparent px-2 text-base md:text-sm"
            >
              <option value={TAKEAWAY}>Bawa pulang</option>
              {tableIds.map((id) => (
                <option key={id} value={id}>
                  Meja {id}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pos-name">Nama (opsional)</Label>
            <Input
              id="pos-name"
              value={customerName}
              maxLength={40}
              autoComplete="off"
              onChange={(event) => setCustomerName(event.target.value)}
              className="h-10"
            />
          </div>
        </div>

        {entries.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Ketuk menu untuk menambahkannya ke pesanan.
          </p>
        ) : (
          <>
            <ul className="divide-y divide-border md:max-h-[40vh] md:overflow-y-auto">
              {entries.map((entry) => (
                <li key={entry.key} className="flex items-start justify-between gap-2 py-2.5">
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => setEditing({ item: entry.item, entry })}
                  >
                    <span className="block text-sm font-medium">{entry.item.name}</span>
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

            <Input
              value={note}
              maxLength={200}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Catatan pesanan (opsional)"
              aria-label="Catatan pesanan"
              className="h-10"
            />

            <Button className="h-14 w-full justify-between px-4 text-base" onClick={() => setIsPaying(true)}>
              <span>Bayar</span>
              <span className="text-lg font-bold tabular-nums">
                {formatRupiah(totalAmount)}
              </span>
            </Button>
            <Button variant="ghost" className="h-9 w-full" onClick={clear}>
              Kosongkan
            </Button>
          </>
        )}
      </section>

      {/* On phones the cart sits below the menu, so keep the way there in reach. */}
      {totalQuantity > 0 && (
        <Button
          className="fixed inset-x-4 bottom-20 z-30 h-12 justify-between px-4 text-base shadow-lg md:hidden"
          onClick={() => cartRef.current?.scrollIntoView({ behavior: "smooth" })}
        >
          <span>{totalQuantity} item</span>
          <span className="tabular-nums">{formatRupiah(totalAmount)}</span>
        </Button>
      )}

      <ItemDialog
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
              {table === TAKEAWAY ? "Bawa pulang" : `Meja ${table}`}, {totalQuantity} item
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
                <div>
                  <p className="text-sm text-muted-foreground">Kembalian</p>
                  <p className="text-3xl font-bold tabular-nums">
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
