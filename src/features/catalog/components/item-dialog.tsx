"use client";

import { useState } from "react";
import { StarIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { MenuImage } from "@/components/menu-image";
import { QuantityStepper } from "@/features/catalog/components/quantity-stepper";
import { formatRupiah } from "@/lib/utils";
import type { CartLine } from "@/features/catalog/cart";
import type { MenuItemView, MenuOptionGroupView } from "@/features/catalog/types";

/** Bottom sheet on phones, a normal centered dialog from `sm` up. */
const SHEET_CLASSES =
  "top-auto bottom-0 max-h-[90dvh] max-w-full translate-y-0 overflow-y-auto rounded-b-none sm:top-1/2 sm:bottom-auto sm:max-w-md sm:-translate-y-1/2 sm:rounded-b-xl";

function formatDelta(priceDelta: number) {
  if (priceDelta === 0) return null;
  const sign = priceDelta > 0 ? "+" : "−";
  return `${sign}${formatRupiah(Math.abs(priceDelta))}`;
}

function groupHint(group: MenuOptionGroupView) {
  if (group.maxSelect <= 1) return group.isRequired ? "Wajib, pilih satu" : "Pilih satu";
  return group.isRequired
    ? `Wajib, maks ${group.maxSelect}`
    : `Boleh pilih sampai ${group.maxSelect}`;
}

export function ItemDialog({
  item,
  line,
  compact = false,
  onClose,
  onSubmit,
}: {
  /** For staff, who know the menu: straight to the choices, no photo or story. */
  compact?: boolean;
  item: MenuItemView | null;
  /** The cart row being edited, or null when adding fresh. */
  line: CartLine | null;
  onClose: () => void;
  onSubmit: (
    optionIds: string[],
    quantity: number,
    note: string | null,
  ) => void;
}) {
  return (
    <Dialog open={item !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={SHEET_CLASSES}>
        {item && (
          // Remount per item (and per edited row) so the form never carries
          // over the previous one's choices.
          <ItemForm
            key={`${item.id}:${line?.optionIds.join(",") ?? "new"}`}
            item={item}
            line={line}
            compact={compact}
            onSubmit={onSubmit}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function initialSelection(item: MenuItemView, line: CartLine | null) {
  const chosen = new Set(line?.optionIds ?? []);
  const selection: Record<string, string[]> = {};

  for (const group of item.optionGroups) {
    const fromCart = group.options
      .filter((option) => chosen.has(option.id))
      .map((option) => option.id);

    if (fromCart.length > 0 || line) {
      selection[group.id] = fromCart;
      continue;
    }

    // Fresh item: pre-answer required single-choice questions with the first
    // (cheapest-listed) option so the common order is one tap.
    selection[group.id] =
      group.isRequired && group.maxSelect <= 1 && group.options[0]
        ? [group.options[0].id]
        : [];
  }

  return selection;
}

function ItemForm({
  item,
  line,
  compact,
  onSubmit,
}: {
  item: MenuItemView;
  line: CartLine | null;
  compact: boolean;
  onSubmit: (
    optionIds: string[],
    quantity: number,
    note: string | null,
  ) => void;
}) {
  const [selection, setSelection] = useState(() => initialSelection(item, line));
  const [quantity, setQuantity] = useState(line?.quantity ?? 1);
  const [note, setNote] = useState(line?.note ?? "");
  const isEditing = line !== null;

  const optionIds = item.optionGroups.flatMap((group) => selection[group.id] ?? []);
  const deltas = item.optionGroups.flatMap((group) =>
    group.options
      .filter((option) => (selection[group.id] ?? []).includes(option.id))
      .map((option) => option.priceDelta),
  );
  const unitPrice = item.price + deltas.reduce((sum, delta) => sum + delta, 0);

  function toggle(group: MenuOptionGroupView, optionId: string, on: boolean) {
    setSelection((current) => {
      const previous = current[group.id] ?? [];
      if (!on) {
        return { ...current, [group.id]: previous.filter((id) => id !== optionId) };
      }
      if (previous.length >= group.maxSelect) return current;
      return { ...current, [group.id]: [...previous, optionId] };
    });
  }

  function handleSubmit() {
    const missing = item.optionGroups.find(
      (group) => group.isRequired && (selection[group.id] ?? []).length === 0,
    );
    if (missing) {
      toast.error(`${missing.name} wajib dipilih.`);
      return;
    }
    onSubmit(optionIds, quantity, note.trim() || null);
  }

  return (
    <div className="min-w-0 space-y-4">
      {!compact && item.imageUrl && (
        <div className="relative -mx-4 -mt-4 aspect-square max-h-[48dvh] w-[calc(100%+2rem)] overflow-hidden rounded-t-xl bg-muted">
          <MenuImage
            src={item.imageUrl}
            alt={`Foto ${item.name}`}
            sizes="(min-width: 640px) 448px, 100vw"
          />
        </div>
      )}

      <DialogHeader>
        <DialogTitle className="pr-8 font-display text-3xl">
          {item.name}
        </DialogTitle>
        {!compact && item.isFeatured && (
          <p className="flex items-center gap-1 text-sm font-medium text-amber-700 dark:text-amber-400">
            <StarIcon className="size-4 fill-current" />
            Menu favorit
          </p>
        )}
        {!compact && item.description && (
          <DialogDescription>{item.description}</DialogDescription>
        )}
      </DialogHeader>

      {!compact && (item.ingredients || item.servingInfo) && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {item.ingredients && (
            <>
              <dt className="text-zinc-500">Komposisi</dt>
              <dd>{item.ingredients}</dd>
            </>
          )}
          {item.servingInfo && (
            <>
              <dt className="text-zinc-500">Penyajian</dt>
              <dd>{item.servingInfo}</dd>
            </>
          )}
        </dl>
      )}

      <p className="text-lg font-bold tabular-nums">
        {formatRupiah(item.price)}
      </p>

      {item.optionGroups.map((group) => {
        const selected = selection[group.id] ?? [];
        const atCap = selected.length >= group.maxSelect;

        return (
          <fieldset key={group.id} className="space-y-2 border-t border-zinc-100 pt-4 dark:border-zinc-800">
            <legend className="sr-only">{group.name}</legend>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                {group.name}
              </span>
              {group.maxSelect <= 1 && !group.isRequired && selected.length > 0 ? (
                // A radio cannot be unticked, so an optional one needs a way out.
                <button
                  type="button"
                  className="text-xs font-medium text-zinc-600 underline underline-offset-2 dark:text-zinc-300"
                  onClick={() =>
                    setSelection((current) => ({ ...current, [group.id]: [] }))
                  }
                >
                  Batal pilih
                </button>
              ) : (
                <span className="text-xs text-zinc-500">{groupHint(group)}</span>
              )}
            </div>

            {group.maxSelect <= 1 ? (
              <RadioGroup
                value={selected[0] ?? null}
                onValueChange={(value) =>
                  setSelection((current) => ({
                    ...current,
                    [group.id]: typeof value === "string" ? [value] : [],
                  }))
                }
              >
                {group.options.map((option) => (
                  <Label
                    key={option.id}
                    className="flex items-center justify-between gap-3 py-1.5 font-normal"
                  >
                    <span className="flex items-center gap-2.5">
                      <RadioGroupItem value={option.id} />
                      {option.name}
                    </span>
                    {formatDelta(option.priceDelta) && (
                      <span className="text-sm text-zinc-500 tabular-nums">
                        {formatDelta(option.priceDelta)}
                      </span>
                    )}
                  </Label>
                ))}
              </RadioGroup>
            ) : (
              <div className="grid gap-2">
                {group.options.map((option) => {
                  const checked = selected.includes(option.id);
                  return (
                    <Label
                      key={option.id}
                      className="flex items-center justify-between gap-3 py-1.5 font-normal"
                    >
                      <span className="flex items-center gap-2.5">
                        <Checkbox
                          checked={checked}
                          // At the cap, the remaining boxes go dead rather than
                          // silently ignoring the tap.
                          disabled={!checked && atCap}
                          onCheckedChange={(next) => toggle(group, option.id, next)}
                        />
                        {option.name}
                      </span>
                      {formatDelta(option.priceDelta) && (
                        <span className="text-sm text-zinc-500 tabular-nums">
                          {formatDelta(option.priceDelta)}
                        </span>
                      )}
                    </Label>
                  );
                })}
              </div>
            )}
          </fieldset>
        );
      })}

      <div className="space-y-2 border-t border-zinc-100 pt-4 dark:border-zinc-800">
        <Label htmlFor="item-note">Catatan (opsional)</Label>
        <Textarea
          id="item-note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={120}
          rows={2}
          placeholder="Contoh: less sugar, tanpa es, panas"
        />
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-zinc-100 pt-4 dark:border-zinc-800">
        <QuantityStepper quantity={quantity} onChange={setQuantity} />

        <Button
          type="button"
          className="h-11 flex-1 text-base"
          onClick={handleSubmit}
        >
          {isEditing ? "Perbarui" : "Tambah"} &middot;{" "}
          {formatRupiah(unitPrice * quantity)}
        </Button>
      </div>

      {isEditing && (
        <Button
          type="button"
          variant="ghost"
          className="h-10 w-full text-destructive"
          onClick={() => onSubmit(optionIds, 0, null)}
        >
          Hapus dari keranjang
        </Button>
      )}
    </div>
  );
}
