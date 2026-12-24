"use client";

import { useState } from "react";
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
import { cancelOrder } from "@/features/orders/actions";
import { useServerActionToast } from "@/hooks/use-server-action-toast";

export function CancelOrderButton({
  orderId,
  queueNumber,
  isPaid,
}: {
  orderId: string;
  queueNumber: number;
  isPaid: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const { isPending, run } = useServerActionToast();

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        className="h-9 text-red-700 dark:text-red-400"
        onClick={() => setOpen(true)}
      >
        Batalkan
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Batalkan pesanan #{queueNumber}?</DialogTitle>
            <DialogDescription>
              {isPaid
                ? "Pesanan ini sudah dibayar. Kembalikan uang pelanggan; penjualannya akan dikeluarkan dari laporan."
                : "Pesanan akan hilang dari papan dan tidak dihitung sebagai penjualan."}
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              run(() => cancelOrder(orderId, reason), {
                successMessage: `Pesanan #${queueNumber} dibatalkan.`,
                errorMessage: "Gagal membatalkan pesanan. Coba lagi.",
                onSuccess: () => setOpen(false),
              });
            }}
          >
            <div className="space-y-2">
              <Label htmlFor={`reason-${orderId}`}>Alasan</Label>
              <Input
                id={`reason-${orderId}`}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={200}
                required
                placeholder="Contoh: salah pesan, pelanggan pergi"
                className="h-10"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={() => setOpen(false)}
              >
                Kembali
              </Button>
              <Button
                type="submit"
                variant="destructive"
                className="h-11"
                disabled={isPending || !reason.trim()}
              >
                {isPending ? "Membatalkan..." : "Batalkan pesanan"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
