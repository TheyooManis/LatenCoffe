import { lineKeyOf, type CartLine } from "@/features/catalog/cart";
import type { CartEntry, MenuCategory } from "@/features/catalog/types";

/** Joins saved cart rows to the live menu, so prices are never stale. */
export function resolveCartEntries(
  lines: readonly CartLine[],
  categories: MenuCategory[],
): CartEntry[] {
  const itemsById = new Map(
    categories.flatMap((category) =>
      category.items.map((item) => [item.id, item] as const),
    ),
  );
  const entries: CartEntry[] = [];

  for (const line of lines) {
    // Anything pulled from the menu since this cart was saved is skipped.
    const item = itemsById.get(line.menuItemId);
    if (!item) continue;

    const options = item.optionGroups
      .flatMap((group) => group.options)
      .filter((option) => line.optionIds.includes(option.id));
    // A choice that has since sold out would silently change the price, so
    // drop the whole row rather than quietly reprice it.
    if (options.length !== line.optionIds.length) continue;

    entries.push({
      key: lineKeyOf(line),
      item,
      options,
      unitPrice: item.price + options.reduce((sum, o) => sum + o.priceDelta, 0),
      quantity: line.quantity,
      note: line.note,
    });
  }

  return entries;
}

export function cartTotals(entries: CartEntry[]) {
  return entries.reduce(
    (totals, entry) => ({
      quantity: totals.quantity + entry.quantity,
      amount: totals.amount + entry.unitPrice * entry.quantity,
    }),
    { quantity: 0, amount: 0 },
  );
}

/** Filters the menu by what the user typed; categories left empty disappear. */
export function searchCatalog(categories: MenuCategory[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return categories;
  return categories
    .map((category) => ({
      ...category,
      items: category.items.filter((item) =>
        [item.name, item.description, item.ingredients, category.name].some(
          (text) => text?.toLowerCase().includes(needle),
        ),
      ),
    }))
    .filter((category) => category.items.length > 0);
}

/** Only ids and quantities travel to the server; it prices the order itself. */
export function toOrderLines(entries: CartEntry[]) {
  return entries.map((entry) => ({
    menuItemId: entry.item.id,
    optionIds: entry.options.map((option) => option.id),
    quantity: entry.quantity,
    note: entry.note,
  }));
}
