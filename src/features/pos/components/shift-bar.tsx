"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { closeShift, openShift } from "@/features/pos/actions";
import type { OpenShiftView } from "@/features/pos/shift-service";
import { useServerActionToast } from "@/hooks/use-server-action-toast";
import { cn, formatClock, formatRupiah } from "@/lib/utils";

/** Opens the cash drawer with a float, and closes it against a physical count. */
export function ShiftBar({ shift }: { shift: OpenShiftView | null }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const { isPending, run } = useServerActionToast();
  const counted = Number(amount);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const done = () => {
      setOpen(false);
      setAmount("");
      setNote("");
    };

    if (!shift) {
      run(() => openShift(counted), {
        successMessage: "Kas dibuka.",
        errorMessage: "Gagal membuka kas. Coba lagi.",
        onSuccess: done,
      });
      return;
    }
    run(() => closeShift(counted, note), {
      errorMessage: "Gagal menutup kas. Coba lagi.",
      onSuccess: ({ difference }) => {
        done();
        if (difference === 0) toast.success("Kas ditutup. Jumlahnya cocok.");
        else
          toast.warning(
            `Kas ditutup. ${difference > 0 ? "Lebih" : "Kurang"} ${formatRupiah(Math.abs(difference))}.`,
          );
      },
    });
  }

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-xl border py-1.5 pr-1.5 pl-3 max-md:w-full",
        shift ? "border-border bg-card" : "border-amber-300 bg-amber-50 dark:bg-amber-950/40",
      )}
    >
      <p className="text-sm leading-snug">
        <span
          aria-hidden
          className={cn(
            "mr-2 inline-block size-2.5 rounded-full",
            shift ? "bg-emerald-500" : "bg-amber-500",
          )}
        />
        <span className="font-semibold">{shift ? "Kas terbuka" : "Kas belum dibuka."}</span>{" "}
        <span className="text-muted-foreground">
          {shift
            ? `sejak ${formatClock(new Date(shift.openedAt))} oleh ${shift.openedByName}`
            : "Tunai belum bisa diterima."}
        </span>
      </p>
      <Button
        variant={shift ? "outline" : "default"}
        className="h-10 px-4"
        onClick={() => setOpen(true)}
      >
        {shift ? "Tutup kas" : "Buka kas"}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{shift ? "Tutup kas" : "Buka kas"}</DialogTitle>
            <DialogDescription>
              {shift
                ? "Hitung uang di laci, lalu masukkan jumlahnya."
                : "Masukkan uang modal yang ada di laci sekarang."}
            </DialogDescription>
          </DialogHeader>

          {shift && (
            <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-sm tabular-nums">
              <dt className="text-muted-foreground">Modal awal</dt>
              <dd className="text-right">{formatRupiah(shift.openingCash)}</dd>
              <dt className="text-muted-foreground">Penjualan tunai</dt>
              <dd className="text-right">{formatRupiah(shift.cashIn)}</dd>
              {shift.cashOut > 0 && (
                <>
                  <dt className="text-muted-foreground">Uang dikembalikan</dt>
                  <dd className="text-right">-{formatRupiah(shift.cashOut)}</dd>
                </>
              )}
              <dt className="border-t border-border pt-1 font-semibold">
                Seharusnya ada
              </dt>
              <dd className="border-t border-border pt-1 text-right font-semibold">
                {formatRupiah(shift.expected)}
              </dd>
            </dl>
          )}

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="space-y-2">
              <Label htmlFor="drawer-amount">
                {shift ? "Uang di laci (Rp)" : "Modal awal (Rp)"}
              </Label>
              <Input
                id="drawer-amount"
                inputMode="numeric"
                autoComplete="off"
                required
                value={amount === "" ? "" : counted.toLocaleString("id-ID")}
                onChange={(event) =>
                  setAmount(event.target.value.replace(/\D/g, "").slice(0, 9))
                }
                className="h-12 text-right text-xl font-semibold tabular-nums md:text-xl"
              />
            </div>
            {shift && amount !== "" && counted !== shift.expected && (
              <div className="space-y-2">
                <p className="text-sm text-amber-800 dark:text-amber-300">
                  Selisih {formatRupiah(counted - shift.expected)}
                </p>
                <Label htmlFor="drawer-note">Catatan selisih (opsional)</Label>
                <Input
                  id="drawer-note"
                  value={note}
                  maxLength={200}
                  onChange={(event) => setNote(event.target.value)}
                />
              </div>
            )}
            <Button
              type="submit"
              className="h-11 w-full"
              disabled={isPending || amount === ""}
            >
              {isPending ? "Menyimpan..." : shift ? "Tutup kas" : "Buka kas"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
