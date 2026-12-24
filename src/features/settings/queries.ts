import { cache } from "react";
import { prisma } from "@/lib/prisma";

export const SETTINGS_ID = 1;

export type StoreSettings = {
  qrisImageUrl: string | null;
  qrisName: string | null;
  address: string | null;
  receiptFooter: string | null;
};

/** The row does not exist until the owner saves for the first time. */
export const getStoreSettings = cache(async (): Promise<StoreSettings> => {
  const row = await prisma.storeSetting.findUnique({
    where: { id: SETTINGS_ID },
    select: {
      qrisImageUrl: true,
      qrisName: true,
      address: true,
      receiptFooter: true,
    },
  });
  return (
    row ?? {
      qrisImageUrl: null,
      qrisName: null,
      address: null,
      receiptFooter: null,
    }
  );
});
