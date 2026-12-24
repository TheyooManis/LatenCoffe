"use client";

import Link from "next/link";
import { PrinterIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintButton() {
  return (
    <div className="flex gap-2">
      <Button
        variant="outline"
        className="h-11"
        nativeButton={false}
        render={<Link href="/dashboard/kasir" />}
      >
        Kembali ke kasir
      </Button>
      <Button className="h-11" onClick={() => window.print()}>
        <PrinterIcon />
        Cetak struk
      </Button>
    </div>
  );
}
