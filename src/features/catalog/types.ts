export type MenuOptionView = {
  id: string;
  name: string;
  priceDelta: number;
};

export type MenuOptionGroupView = {
  id: string;
  name: string;
  isRequired: boolean;
  maxSelect: number;
  options: MenuOptionView[];
};

export type MenuItemView = {
  id: string;
  name: string;
  description: string | null;
  ingredients: string | null;
  servingInfo: string | null;
  isFeatured: boolean;
  price: number;
  imageUrl: string | null;
  optionGroups: MenuOptionGroupView[];
};

export type MenuCategory = {
  id: string;
  name: string;
  items: MenuItemView[];
};

/** A saved cart row joined to the menu as it exists right now. */
export type CartEntry = {
  key: string;
  item: MenuItemView;
  options: MenuOptionView[];
  /** Base price plus the chosen options, for one unit. */
  unitPrice: number;
  quantity: number;
  note: string | null;
};
