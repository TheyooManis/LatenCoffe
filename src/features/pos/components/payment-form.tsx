"use client";

import { useState } from "react";
import { BanknoteIcon, LandmarkIcon, QrCodeIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PaymentInput } from "@/features/orders/order-service";
import type { PaymentMethod } from "@/lib/generated/prisma/enums";
import { cn, formatRupiah, PAYMENT_METHOD_LABEL } from "@/lib/utils";

const ICONS = {
  TUNAI: BanknoteIcon,
  QRIS: QrCodeIcon,
  VIRTUAL_ACCOUNT: LandmarkIcon,
};

/** Notes a customer is likely to hand over for this total. */
function cashSuggestions(total: number) {
  const roundedUp = [10_000, 20_000, 50_000, 100_000].map(
    (note) => Math.ceil(total / note) * note,
  );
  return [...new Set([total, ...roundedUp])].sort((a, b) => a - b).slice(0, 4);
}

/** Takes a payment for a known total; shared by the POS and the order board. */
export function PaymentForm({
  total,
  methods,
  initialMethod,
  qrisImageUrl,
  isPending,
  onSubmit,
}: {
  total: number;
  methods: PaymentMethod[];
  initialMethod: PaymentMethod;
  qrisImageUrl: string | null;
  isPending: boolean;
  onSubmit: (payment: PaymentInput) => void;
}) {
  const [method, setMethod] = useState(initialMethod);
  const [cash, setCash] = useState("");
  const cashReceived = Number(cash);
  const change = cashReceived - total;
  const isShort = method === "TUNAI" && (cash === "" || change < 0);

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit({
          method,
          cashReceived: method === "TUNAI" ? cashReceived : null,
        });
      }}
    >
      <div className="flex items-center justify-between rounded-xl bg-laten-green px-4 py-3 text-laten-cream">
        <span className="text-sm">Total</span>
        <span className="text-3xl font-bold tabular-nums">{formatRupiah(total)}</span>
      </div>

      <div
        role="group"
        aria-label="Metode pembayaran"
        className="grid auto-cols-fr grid-flow-col gap-2"
      >
        {methods.map((value) => {
          const Icon = ICONS[value];
          return (
            <button
              key={value}
              type="button"
              aria-pressed={method === value}
              onClick={() => setMethod(value)}
              className={cn(
                "flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-sm leading-tight font-medium",
                method === value
                  ? "border-primary bg-primary/10 text-foreground ring-1 ring-primary"
                  : "border-border text-muted-foreground hover:bg-muted",
              )}
            >
              <Icon className="size-5" />
              {PAYMENT_METHOD_LABEL[value]}
            </button>
          );
        })}
      </div>

      {method === "TUNAI" && (
        <div className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="cash-received">Uang diterima (Rp)</Label>
            <Input
              id="cash-received"
              inputMode="numeric"
              autoComplete="off"
              value={cash === "" ? "" : cashReceived.toLocaleString("id-ID")}
              onChange={(event) =>
                setCash(event.target.value.replace(/\D/g, "").slice(0, 9))
              }
              className="h-12 text-right text-xl font-semibold tabular-nums md:text-xl"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            {cashSuggestions(total).map((amount) => (
              <Button
                key={amount}
                type="button"
                variant="outline"
                className={cn(
                  "h-12 text-base tabular-nums",
                  cashReceived === amount && "border-primary ring-1 ring-primary",
                )}
                onClick={() => setCash(String(amount))}
              >
                {amount === total ? "Uang pas" : formatRupiah(amount)}
              </Button>
            ))}
          </div>
          {cash !== "" && (
            <p
              className={cn(
                "flex items-center justify-between rounded-xl px-4 py-3 text-sm font-medium",
                change < 0
                  ? "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400"
                  : "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
              )}
            >
              <span>{change < 0 ? "Kurang" : "Kembalian"}</span>
              <span className="text-2xl font-bold tabular-nums">
                {formatRupiah(Math.abs(change))}
              </span>
            </p>
          )}
        </div>
      )}

      {method === "QRIS" &&
        (qrisImageUrl ? (
          <div className="text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrisImageUrl}
              alt="QRIS Laten Coffee Shop"
              className="mx-auto max-h-64 rounded-lg bg-white object-contain"
            />
            <p className="mt-2 text-sm text-muted-foreground">
              Pastikan uang sudah masuk sebelum menekan tombol di bawah.
            </p>
          </div>
        ) : (
          <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
            Gambar QRIS belum diunggah. Owner bisa menambahkannya di halaman
            Pengaturan.
          </p>
        ))}

      <Button
        type="submit"
        className="h-12 w-full text-base"
        disabled={isPending || isShort}
      >
        {isPending ? "Menyimpan..." : "Pembayaran diterima"}
      </Button>
    </form>
  );
}
