import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/features/auth/auth";
import { StoreSettingsForm } from "@/features/settings/components/store-settings-form";
import { getStoreSettings } from "@/features/settings/queries";

export const metadata: Metadata = { title: "Pengaturan | Laten Coffee Shop" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await auth();
  if (session?.user?.role !== "OWNER") redirect("/dashboard");

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl">Pengaturan</h1>
      <StoreSettingsForm settings={await getStoreSettings()} />
    </div>
  );
}
