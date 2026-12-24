"use client";

import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { setMenuItemAvailability } from "@/features/menu/actions";
import { useServerActionToast } from "@/hooks/use-server-action-toast";

export function AvailabilitySwitch({
  itemId,
  itemName,
  isAvailable,
  size = "default",
}: {
  itemId: string;
  itemName: string;
  isAvailable: boolean;
  size?: "sm" | "default" | "lg";
}) {
  const [checked, setChecked] = useState(isAvailable);
  // Follow the server when someone else flips the same item.
  const [lastSaved, setLastSaved] = useState(isAvailable);
  if (lastSaved !== isAvailable) {
    setLastSaved(isAvailable);
    setChecked(isAvailable);
  }
  const { isPending, run } = useServerActionToast();

  return (
    <Switch
      size={size}
      aria-label={`${itemName} tersedia`}
      checked={checked}
      disabled={isPending}
      onCheckedChange={(value) => {
        setChecked(value);
        run(() => setMenuItemAvailability(itemId, value), {
          errorMessage: "Gagal memperbarui ketersediaan.",
          onError: () => setChecked(!value),
        });
      }}
    />
  );
}
