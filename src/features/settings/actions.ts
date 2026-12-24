"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { runAction, UserError } from "@/lib/action-result";
import { deleteStoredImage, storagePathFromPublicUrl } from "@/lib/storage";
import { requireOwner } from "@/features/auth/guards";
import { getStoreSettings, SETTINGS_ID } from "@/features/settings/queries";

export async function saveStoreSettings(formData: FormData) {
  return runAction(async () => {
    await requireOwner();

    const text = (name: string, maxLength: number) =>
      String(formData.get(name) ?? "").trim().slice(0, maxLength) || null;

    const previous = await getStoreSettings();
    const qrisImageUrl = text("qrisImageUrl", 1000);

    // Customers pay to whatever this image says, so it may only ever be a file
    // that was uploaded through this app.
    if (
      qrisImageUrl &&
      qrisImageUrl !== previous.qrisImageUrl &&
      !storagePathFromPublicUrl(qrisImageUrl)
    ) {
      throw new UserError("Gambar QRIS tidak valid. Unggah ulang gambarnya.");
    }

    const data = {
      qrisImageUrl,
      qrisName: text("qrisName", 80),
      address: text("address", 200),
      receiptFooter: text("receiptFooter", 200),
    };
    await prisma.storeSetting.upsert({
      where: { id: SETTINGS_ID },
      update: data,
      create: { id: SETTINGS_ID, ...data },
    });

    if (previous.qrisImageUrl && previous.qrisImageUrl !== qrisImageUrl) {
      // The new QRIS is already live; a leftover file is not worth failing for.
      await deleteStoredImage(previous.qrisImageUrl).catch(() => {});
    }
    revalidatePath("/dashboard", "layout");
  });
}
