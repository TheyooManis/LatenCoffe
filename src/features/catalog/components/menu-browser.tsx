"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  CoffeeIcon,
  PlusIcon,
  SearchIcon,
  ShoppingBagIcon,
  StarIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Wordmark } from "@/components/layout/brand";
import { MenuImage } from "@/components/menu-image";
import { useCart } from "@/features/catalog/use-cart";
import { lineKeyOf, type CartLine } from "@/features/catalog/cart";
import {
  cartTotals,
  resolveCartEntries,
  searchCatalog,
} from "@/features/catalog/cart-entries";
import type { MenuCategory, MenuItemView } from "@/features/catalog/types";
import { cn, formatRupiah } from "@/lib/utils";

/** Photos on screen before any scrolling, on a phone. */
const EAGER_PHOTOS = 4;

// Fetched once the menu and its photos are on screen (or on the first tap), so
// they never compete with them for a weak signal.
const ItemDialog = dynamic(
  () => import("@/features/catalog/components/item-dialog").then((m) => m.ItemDialog),
  { ssr: false },
);
const CartDialog = dynamic(
  () => import("@/features/catalog/components/cart-dialog").then((m) => m.CartDialog),
  { ssr: false },
);

/** True once the page has finished loading and the phone has a quiet moment. */
function usePageSettled() {
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    let timer: number | undefined;
    const settle = () => {
      timer = window.setTimeout(() => setSettled(true), 300);
    };
    if (document.readyState === "complete") settle();
    else window.addEventListener("load", settle, { once: true });

    return () => {
      window.removeEventListener("load", settle);
      window.clearTimeout(timer);
    };
  }, []);

  return settled;
}

export function MenuBrowser({
  tableToken,
  tableId,
  categories,
}: {
  tableToken: string;
  tableId: number;
  categories: MenuCategory[];
}) {
  const { lines, upsertLine, clear } = useCart(tableToken);
  const [editing, setEditing] = useState<{
    item: MenuItemView;
    line: CartLine | null;
  } | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const settled = usePageSettled();
  const sections = useRef(new Map<string, HTMLElement>());

  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);

  const entries = useMemo(
    () => resolveCartEntries(lines, categories),
    [lines, categories],
  );
  const visible = useMemo(
    () => searchCatalog(categories, deferredQuery),
    [categories, deferredQuery],
  );
  const quantityByItem = new Map<string, number>();
  for (const entry of entries) {
    quantityByItem.set(
      entry.item.id,
      (quantityByItem.get(entry.item.id) ?? 0) + entry.quantity,
    );
  }

  const { quantity: totalQuantity, amount: totalAmount } = cartTotals(entries);
  function handleItemSubmit(
    optionIds: string[],
    quantity: number,
    note: string | null,
  ) {
    if (editing) {
      upsertLine({
        replaceKey: editing.line ? lineKeyOf(editing.line) : undefined,
        menuItemId: editing.item.id,
        optionIds,
        quantity,
        note,
      });
    }
    setEditing(null);
  }

  return (
    <>
      <header className="sticky top-0 z-30 bg-laten-green text-laten-cream full-bleed [--bleed:var(--color-laten-green)] lg:flex lg:flex-wrap lg:items-center lg:gap-x-6 lg:px-6 lg:pt-3 [@media(max-height:500px)]:static">
        <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-3 lg:contents">
          <Wordmark className="text-4xl lg:order-1 lg:pb-3" />
          <h1 className="rounded-lg lg:order-3 lg:mb-3 bg-laten-mustard px-3 pt-2 pb-1.5 font-display text-2xl text-zinc-900">
            Meja {tableId}
          </h1>
        </div>

        {categories.length > 0 && (
          <div className="relative px-4 pb-3 lg:order-2 lg:flex-1 lg:px-0">
            <SearchIcon className="pointer-events-none absolute top-3.5 left-7 size-4 lg:left-3 text-zinc-500" />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari menu"
              aria-label="Cari menu"
              className="h-11 border-transparent bg-card pl-9 text-foreground"
            />
          </div>
        )}

        {visible.length > 1 && (
          <nav className="flex gap-2 overflow-x-auto px-4 lg:order-4 lg:w-full lg:px-0 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {visible.map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() =>
                  sections.current.get(category.id)?.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                  })
                }
                className="h-10 shrink-0 rounded-full border border-laten-cream/35 px-3.5 text-sm font-medium transition-colors hover:bg-laten-cream/10 active:bg-laten-cream active:text-laten-green"
              >
                {category.name}
              </button>
            ))}
          </nav>
        )}
      </header>

      {/* Main Content: Split-layout on Desktop/Tablet Landscape (lg:) */}
      <div className="flex-1 lg:grid lg:grid-cols-[1fr_320px] xl:grid-cols-[1fr_360px] lg:items-start lg:gap-8 lg:p-6">
        <main className="flex-1 px-4 pb-6 lg:px-0 lg:pb-0">
          {categories.length === 0 ? (
            <p className="py-20 text-center text-sm text-zinc-500">
              Menu belum tersedia. Silakan tanyakan ke kasir.
            </p>
          ) : visible.length === 0 ? (
            <p className="py-20 text-center text-sm text-zinc-500">
              Tidak ada menu yang cocok dengan &quot;{query}&quot;.
            </p>
          ) : (
            visible.map((category, categoryIndex) => (
              <section
                key={category.id}
                ref={(node) => {
                  if (node) sections.current.set(category.id, node);
                  else sections.current.delete(category.id);
                }}
                className="scroll-mt-44 lg:scroll-mt-32 [@media(max-height:500px)]:scroll-mt-0 pt-6 first:pt-4"
              >
                <h2 className="mb-3 font-display text-3xl text-laten-green dark:text-laten-cream">
                  {category.name}
                </h2>

                <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3">
                  {category.items.map((item, itemIndex) => {
                    const quantity = quantityByItem.get(item.id) ?? 0;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setEditing({ item, line: null })}
                        className="group flex flex-col rounded-xl text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
                      >
                        <span className="relative block aspect-[4/5] w-full overflow-hidden rounded-xl bg-muted">
                          {item.imageUrl ? (
                            <MenuImage
                              src={item.imageUrl}
                              eager={categoryIndex === 0 && itemIndex < EAGER_PHOTOS}
                              // Below the real 50vw on purpose: every phone then shares one
                              // 384px copy, twice the size of the tile and half the data.
                              sizes="(min-width: 1024px) 230px, (min-width: 640px) 33vw, 29vw"
                            />
                          ) : (
                            <span className="flex size-full items-center justify-center">
                              <CoffeeIcon className="size-10 text-zinc-400" />
                            </span>
                          )}
                          {item.isFeatured && (
                            <span className="absolute top-2 left-2 flex items-center gap-1 rounded-md bg-laten-red px-1.5 py-0.5 text-xs font-semibold text-white">
                              <StarIcon className="size-3 fill-current" />
                              Favorit
                            </span>
                          )}
                          <span
                            className={cn(
                              "absolute right-2 bottom-2 flex size-9 items-center justify-center rounded-full text-sm font-bold shadow-sm",
                              quantity > 0
                                ? "bg-laten-green text-laten-cream"
                                : "bg-laten-mustard text-zinc-900",
                            )}
                          >
                            {quantity > 0 ? quantity : <PlusIcon className="size-5" />}
                          </span>
                        </span>
                        <span className="mt-2 text-[15px] leading-snug font-semibold">
                          {item.name}
                        </span>
                        {item.description && (
                          <span className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                            {item.description}
                          </span>
                        )}
                        <span className="mt-1 text-sm font-semibold tabular-nums">
                          {formatRupiah(item.price)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </main>

        {/* Desktop Sticky Order Summary Sidebar */}
        <aside className="hidden lg:sticky lg:top-36 lg:block lg:rounded-2xl lg:border lg:border-zinc-200/90 lg:bg-white lg:p-5 lg:shadow-xs dark:lg:border-zinc-800 dark:lg:bg-zinc-900/80">
          <div className="border-b border-zinc-100 pb-3 dark:border-zinc-800">
            <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
              Keranjang Pesanan
            </h3>
            <p className="text-xs text-zinc-500">Meja {tableId} &middot; {totalQuantity} item dipilih</p>
          </div>

          {entries.length === 0 ? (
            <div className="py-10 text-center">
              <CoffeeIcon className="mx-auto size-8 text-zinc-300 dark:text-zinc-700" />
              <p className="mt-2 text-sm font-medium text-zinc-600 dark:text-zinc-400">
                Keranjang masih kosong
              </p>
              <p className="mt-0.5 text-xs text-zinc-400">
                Pilih menu di samping untuk menambahkan ke pesanan
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <ul className="max-h-72 space-y-3 overflow-y-auto pr-1">
                {entries.map((entry) => (
                  <li
                    key={entry.key}
                    className="flex items-start justify-between gap-2 border-b border-zinc-100 pb-2.5 dark:border-zinc-800/60"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {entry.item.name}
                      </p>
                      {entry.options.length > 0 && (
                        <p className="text-xs text-zinc-500">
                          {entry.options.map((o) => o.name).join(", ")}
                        </p>
                      )}
                      <p className="mt-0.5 text-xs font-medium text-zinc-700 tabular-nums dark:text-zinc-300">
                        {formatRupiah(entry.unitPrice * entry.quantity)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          upsertLine({
                            replaceKey: entry.key,
                            menuItemId: entry.item.id,
                            optionIds: entry.options.map((o) => o.id),
                            quantity: entry.quantity - 1,
                            note: entry.note,
                          })
                        }
                        className="flex size-9 items-center justify-center rounded-md border border-zinc-200 text-xs font-bold text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300"
                      >
                        -
                      </button>
                      <span className="w-4 text-center text-xs font-semibold tabular-nums">
                        {entry.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          upsertLine({
                            replaceKey: entry.key,
                            menuItemId: entry.item.id,
                            optionIds: entry.options.map((o) => o.id),
                            quantity: entry.quantity + 1,
                            note: entry.note,
                          })
                        }
                        className="flex size-9 items-center justify-center rounded-md border border-zinc-200 text-xs font-bold text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300"
                      >
                        +
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="border-t border-zinc-200/90 pt-3 dark:border-zinc-800">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">Total</span>
                  <span className="text-base font-bold text-zinc-900 tabular-nums dark:text-white">
                    {formatRupiah(totalAmount)}
                  </span>
                </div>

                <Button
                  type="button"
                  className="mt-3.5 h-11 w-full rounded-xl font-semibold"
                  onClick={() => setCartOpen(true)}
                >
                  Lanjut ke Pembayaran
                </Button>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Floating Bottom Cart Bar for Mobile & Tablet (< lg) */}
      {totalQuantity > 0 && (
        <div className="sticky bottom-0 z-30 border-t border-border bg-background/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden dark:border-zinc-800 dark:bg-zinc-950/95">
          <Button
            type="button"
            className="h-12 w-full justify-between rounded-xl px-4 text-base font-semibold shadow-xs"
            onClick={() => setCartOpen(true)}
          >
            <span className="flex items-center gap-2">
              <ShoppingBagIcon className="size-5" />
              {totalQuantity} item
            </span>
            <span className="tabular-nums">{formatRupiah(totalAmount)}</span>
          </Button>
        </div>
      )}

      {(settled || editing) && (
        <ItemDialog
          item={editing?.item ?? null}
          line={editing?.line ?? null}
          onClose={() => setEditing(null)}
          onSubmit={handleItemSubmit}
        />
      )}

      {(settled || cartOpen) && (
        <CartDialog
          open={cartOpen}
          onOpenChange={setCartOpen}
          tableToken={tableToken}
          tableId={tableId}
          entries={entries}
          onChangeQuantity={(entry, quantity) =>
            upsertLine({
              replaceKey: entry.key,
              menuItemId: entry.item.id,
              optionIds: entry.options.map((option) => option.id),
              quantity,
              note: entry.note,
            })
          }
          onEditEntry={(entry) => {
            setCartOpen(false);
            setEditing({
              item: entry.item,
              line: {
                menuItemId: entry.item.id,
                optionIds: entry.options.map((option) => option.id),
                quantity: entry.quantity,
                note: entry.note,
              },
            });
          }}
          onOrdered={() => {
            setCartOpen(false);
            clear();
          }}
        />
      )}
    </>
  );
}
