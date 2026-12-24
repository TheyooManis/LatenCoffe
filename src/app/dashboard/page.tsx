import Link from "next/link";
import { auth } from "@/features/auth/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ExportSalesDialog } from "@/features/reports/components/export-sales-dialog";
import { SalesAnalyticsClient } from "@/features/reports/components/sales-analytics-client";
import { getDashboardStats } from "@/features/reports/dashboard-stats";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await auth();
  const isOwner = session?.user?.role === "OWNER";

  const statsData = isOwner ? await getDashboardStats() : null;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl">
            Selamat datang, {session?.user?.name}
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {session?.user?.email} &middot;{" "}
            {isOwner ? "Owner" : "Admin / Kasir"} &middot; Laten Coffee Shop
          </p>
        </div>

        {isOwner && (
          <div className="flex items-center gap-2">
            <ExportSalesDialog />
          </div>
        )}
      </div>

      {/* Visual Analytics for Owner */}
      {isOwner && statsData && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Ringkasan &amp; Statistik Penjualan
            </h2>
            <span className="text-xs text-zinc-400">
              Dihitung dari pesanan yang sudah dibayar
            </span>
          </div>
          <SalesAnalyticsClient data={statsData} />
        </section>
      )}

      {/* Quick Navigation Cards */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Menu Navigasi Cepat
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Link href="/dashboard/kasir" className="block">
            <Card className="h-full transition-colors hover:border-zinc-300 dark:hover:border-zinc-700">
              <CardHeader>
                <CardTitle className="text-base">Kasir</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Catat pesanan langsung, terima pembayaran, dan cetak struk.
                </p>
              </CardContent>
            </Card>
          </Link>

          <Link href="/dashboard/orders" className="block">
            <Card className="h-full transition-colors hover:border-zinc-300 dark:hover:border-zinc-700">
              <CardHeader>
                <CardTitle className="text-base">Pesanan Masuk</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Pantau pesanan live per meja dan ubah statusnya sampai selesai.
                </p>
              </CardContent>
            </Card>
          </Link>

          <Link href="/dashboard/menu" className="block">
            <Card className="h-full transition-colors hover:border-zinc-300 dark:hover:border-zinc-700">
              <CardHeader>
                <CardTitle className="text-base">
                  {isOwner ? "Kelola Menu" : "Stok Menu"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  {isOwner
                    ? "Tambah, ubah, atau atur harga item menu, kategori, dan pilihan ukuran/topping."
                    : "Tandai menu dan pilihan yang tersedia atau habis."}
                </p>
              </CardContent>
            </Card>
          </Link>

          {isOwner && (
            <Link href="/dashboard/pengaturan" className="block">
              <Card className="h-full transition-colors hover:border-zinc-300 dark:hover:border-zinc-700">
                <CardHeader>
                  <CardTitle className="text-base">Pengaturan</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    Unggah QRIS dan atur isi struk.
                  </p>
                </CardContent>
              </Card>
            </Link>
          )}

            <Link href="/dashboard/meja" className="block">
              <Card className="h-full transition-colors hover:border-zinc-300 dark:hover:border-zinc-700">
                <CardHeader>
                  <CardTitle className="text-base">Meja &amp; QR</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    Cetak QR untuk ditempel di tiap meja, tambah meja, atau ganti QR yang bocor.
                  </p>
                </CardContent>
              </Card>
            </Link>
        </div>
      </section>
    </div>
  );
}
