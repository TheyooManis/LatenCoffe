"use client";

import { useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { deleteUploadedImage } from "@/features/menu/actions";
import { ImageUploadField } from "@/features/menu/components/image-upload-field";
import { saveStoreSettings } from "@/features/settings/actions";
import type { StoreSettings } from "@/features/settings/queries";
import { useServerActionToast } from "@/hooks/use-server-action-toast";

export function StoreSettingsForm({ settings }: { settings: StoreSettings }) {
  const [form, setForm] = useState({
    qrisName: settings.qrisName ?? "",
    address: settings.address ?? "",
    receiptFooter: settings.receiptFooter ?? "",
  });
  const [qrisImageUrl, setQrisImageUrl] = useState(settings.qrisImageUrl);
  const [isUploading, setIsUploading] = useState(false);
  // Uploaded in this visit but not saved yet.
  const uploaded = useRef<string[]>([]);
  const { isPending, run } = useServerActionToast();
  const isUnsaved = qrisImageUrl !== settings.qrisImageUrl;

  const rememberUpload = useCallback((url: string) => {
    uploaded.current.push(url);
  }, []);

  const field = (name: keyof typeof form) => ({
    id: name,
    name,
    value: form[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
      setForm((current) => ({ ...current, [name]: event.target.value })),
  });

  function handleSubmit(formData: FormData) {
    run(() => saveStoreSettings(formData), {
      successMessage: "Pengaturan disimpan.",
      errorMessage: "Gagal menyimpan pengaturan. Coba lagi.",
      onSuccess: () => {
        for (const url of uploaded.current) {
          if (url !== qrisImageUrl) void deleteUploadedImage(url).catch(() => {});
        }
        uploaded.current = [];
      },
    });
  }

  return (
    <form action={handleSubmit} className="grid max-w-xl grid-cols-1 gap-6 lg:max-w-none lg:grid-cols-2 lg:items-start">
      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <div>
          <h2 className="font-semibold">QRIS</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Gambar ini tampil di HP pelanggan setelah memesan dan di halaman
            Kasir. Pastikan seluruh kode QR terlihat jelas.
          </p>
        </div>
        <ImageUploadField
          name="qrisImageUrl"
          label="Gambar QRIS"
          contain
          value={qrisImageUrl}
          onChange={setQrisImageUrl}
          onUploaded={rememberUpload}
          onUploadingChange={setIsUploading}
        />
        {isUnsaved && (
          <p className="text-sm text-amber-800 dark:text-amber-300">
            Perubahan gambar belum berlaku. Tekan Simpan.
          </p>
        )}
        <div className="space-y-2">
          <Label htmlFor="qrisName">Nama merchant di QRIS</Label>
          <Input {...field("qrisName")} maxLength={80} placeholder="LATEN COFFEE SHOP" />
          <p className="text-sm text-muted-foreground">
            Pelanggan mencocokkan nama ini sebelum membayar.
          </p>
        </div>
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <h2 className="font-semibold">Struk</h2>
        <div className="space-y-2">
          <Label htmlFor="address">Alamat (opsional)</Label>
          <Input {...field("address")} maxLength={200} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="receiptFooter">Pesan di bawah struk</Label>
          <Input
            {...field("receiptFooter")}
            maxLength={200}
            placeholder="Terima kasih, sampai jumpa lagi"
          />
        </div>
      </section>

      <Button type="submit" className="h-11 px-6 sm:justify-self-end lg:col-span-2" disabled={isPending || isUploading}>
        {isPending ? "Menyimpan..." : isUploading ? "Menunggu unggahan..." : "Simpan"}
      </Button>
    </form>
  );
}
