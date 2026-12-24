"use client";

import { useCallback, useRef } from "react";

function newId() {
  // Not crypto.randomUUID: it is missing on plain-http pages, which is how a
  // phone on the cafe's own network may open the app.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Id that stays the same while the same payload is retried, so the server can
 * tell a retry from a new order. Call `reset` after a success: ordering the
 * same thing again on purpose must create a second order.
 */
export function useRequestId() {
  const current = useRef<{ payload: string; id: string } | null>(null);

  const idFor = useCallback((payload: unknown) => {
    const serialised = JSON.stringify(payload);
    if (current.current?.payload !== serialised) {
      current.current = { payload: serialised, id: newId() };
    }
    return current.current.id;
  }, []);

  const reset = useCallback(() => {
    current.current = null;
  }, []);

  return { idFor, reset };
}
