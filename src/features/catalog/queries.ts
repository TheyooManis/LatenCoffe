import { prisma } from "@/lib/prisma";
import type { MenuCategory } from "@/features/catalog/types";

/** Everything that can be ordered right now, for the table menu and the POS. */
export async function getCatalog(): Promise<MenuCategory[]> {
  const categories = await prisma.category.findMany({
    orderBy: { order: "asc" },
    select: {
      id: true,
      name: true,
      menuItems: {
        where: { isAvailable: true },
        orderBy: [{ isFeatured: "desc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          description: true,
          ingredients: true,
          servingInfo: true,
          isFeatured: true,
          price: true,
          imageUrl: true,
          optionGroups: {
            orderBy: [{ order: "asc" }, { name: "asc" }],
            select: {
              id: true,
              name: true,
              isRequired: true,
              maxSelect: true,
              options: {
                // Sold-out choices are hidden rather than shown disabled, so
                // the customer never taps something that cannot be made.
                where: { isAvailable: true },
                orderBy: [{ order: "asc" }, { name: "asc" }],
                select: { id: true, name: true, priceDelta: true },
              },
            },
          },
        },
      },
    },
  });

  return categories
    .map((category) => ({
      id: category.id,
      name: category.name,
      items: category.menuItems
        // An item whose required question has no answers left cannot be made at
        // all, so it is hidden rather than shown as an unorderable dead end.
        .filter((item) =>
          item.optionGroups.every(
            (group) => !group.isRequired || group.options.length > 0,
          ),
        )
        // An optional group with nothing left in it is just an empty heading.
        .map((item) => ({
          ...item,
          optionGroups: item.optionGroups.filter(
            (group) => group.options.length > 0,
          ),
        })),
    }))
    .filter((category) => category.items.length > 0);
}
