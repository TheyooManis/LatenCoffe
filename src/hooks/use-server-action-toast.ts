"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/action-result";

type RunOptions<T> = {
  successMessage?: string;
  /** Shown when the action crashes or the network drops. Expected failures
   *  carry their own message from the server. */
  errorMessage: string;
  onSuccess?: (result: T) => void;
  onError?: () => void;
};

export function useServerActionToast() {
  const [isPending, startTransition] = useTransition();

  function run<T>(
    action: () => Promise<ActionResult<T>>,
    options: RunOptions<T>,
  ) {
    startTransition(async () => {
      let result: ActionResult<T>;
      try {
        result = await action();
      } catch {
        result = { ok: false, error: options.errorMessage };
      }

      if (!result.ok) {
        options.onError?.();
        toast.error(result.error);
        return;
      }
      if (options.successMessage) toast.success(options.successMessage);
      options.onSuccess?.(result.data);
    });
  }

  return { isPending, run };
}
