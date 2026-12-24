"use client";

import { useState } from "react";
import { ArmchairIcon, ShoppingBagIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** An order without a table leaves the shop. */
export const TAKEAWAY = null;

const CHOICE =
  "flex h-12 items-center justify-center gap-2 rounded-lg border text-sm font-semibold";
const CHOSEN = "border-transparent bg-primary text-primary-foreground";
const NOT_CHOSEN = "border-border hover:bg-muted";

/** Takeaway or a table, with every table one tap away instead of in a list. */
export function PlacePicker({
  tableIds,
  value,
  onChange,
}: {
  tableIds: number[];
  value: number | null;
  onChange: (tableId: number | null) => void;
}) {
  const [isChoosing, setIsChoosing] = useState(false);
  const forTable = value !== TAKEAWAY;

  return (
    <div role="group" aria-label="Pesanan untuk" className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          aria-pressed={!forTable}
          onClick={() => {
            onChange(TAKEAWAY);
            setIsChoosing(false);
          }}
          className={cn(CHOICE, forTable ? NOT_CHOSEN : CHOSEN)}
        >
          <ShoppingBagIcon className="size-4" />
          Bawa pulang
        </button>
        <button
          type="button"
          aria-pressed={forTable}
          aria-expanded={isChoosing}
          disabled={tableIds.length === 0}
          onClick={() => setIsChoosing((choosing) => !choosing)}
          className={cn(CHOICE, "disabled:opacity-50", forTable ? CHOSEN : NOT_CHOSEN)}
        >
          <ArmchairIcon className="size-4" />
          {forTable ? `Meja ${value}` : "Pilih meja"}
        </button>
      </div>

      {isChoosing && (
        <div className="grid max-h-40 grid-cols-5 gap-2 overflow-y-auto rounded-lg bg-muted p-2">
          {tableIds.map((id) => (
            <button
              key={id}
              type="button"
              aria-label={`Meja ${id}`}
              aria-pressed={value === id}
              onClick={() => {
                onChange(id);
                setIsChoosing(false);
              }}
              className={cn(
                "h-11 rounded-lg border text-base font-bold tabular-nums",
                value === id ? CHOSEN : "border-border bg-card hover:border-primary",
              )}
            >
              {id}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
