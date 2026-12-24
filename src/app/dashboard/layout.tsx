import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/features/auth/auth";
import { SessionProvider } from "@/features/auth/components/session-provider";
import { Wordmark } from "@/components/layout/brand";
import { UserMenu } from "@/components/layout/user-menu";
import { BottomNav, TopNav } from "@/components/layout/dashboard-nav";
import {
  AlertSoundButton,
  OrderAlerts,
} from "@/features/orders/components/order-alerts";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/");
  }
  const isOwner = session.user.role === "OWNER";

  async function signOutAction() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  return (
    <SessionProvider>
    <OrderAlerts>
    {/* print: only the QR sheet and receipts are meant to reach paper. */}
    <div className="min-h-screen bg-background print:bg-white">
      <header className="sticky top-0 z-30 bg-laten-green text-laten-cream print:hidden">
        <div className="mx-auto flex h-14 w-full max-w-6xl 2xl:max-w-[88rem] items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="flex items-center gap-2.5 transition-opacity hover:opacity-90">
              <Wordmark className="text-2xl" />
              <span className="rounded-md bg-laten-mustard px-1.5 py-0.5 text-xs font-semibold text-zinc-900">
                {isOwner ? "Owner" : "Kasir"}
              </span>
            </Link>

            <TopNav />
          </div>

          <div className="flex items-center gap-2">
            <AlertSoundButton />
            <UserMenu
              name={session.user.name}
              email={session.user.email}
              isOwner={isOwner}
              signOutAction={signOutAction}
            />
          </div>
        </div>
      </header>
      <BottomNav />

      <main className="mx-auto w-full max-w-6xl px-4 pt-5 pb-24 sm:px-6 sm:pt-8 lg:pb-8 2xl:max-w-[88rem] print:max-w-none print:p-0">
        {children}
      </main>
    </div>
    </OrderAlerts>
    </SessionProvider>
  );
}
