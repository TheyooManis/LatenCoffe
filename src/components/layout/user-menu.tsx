"use client";

import Link from "next/link";
import { UserRoundIcon } from "lucide-react";
import { SETUP_NAV_ITEMS } from "@/components/layout/dashboard-nav";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function UserMenu({
  name,
  email,
  isOwner,
  signOutAction,
}: {
  name?: string | null;
  email?: string | null;
  isOwner: boolean;
  signOutAction: () => Promise<void>;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Menu akun"
        className="flex items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-laten-mustard"
      >
        <span className="flex size-9 items-center justify-center rounded-full bg-laten-cream text-sm font-semibold text-laten-green">
          {(name ?? "?").slice(0, 1).toUpperCase()}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {/* Base UI's GroupLabel reads its group from context, so it must sit
            inside a Group — outside one it throws when the menu opens. */}
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <p className="font-medium">{name}</p>
            <p className="text-xs font-normal text-zinc-500">{email}</p>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/dashboard/profil" />}>
          <UserRoundIcon />
          Profil &amp; kata sandi
        </DropdownMenuItem>
        {SETUP_NAV_ITEMS.filter((item) => isOwner || !item.ownerOnly).map(
          (item) => (
            <DropdownMenuItem key={item.href} render={<Link href={item.href} />}>
              <item.icon />
              {item.label}
            </DropdownMenuItem>
          ),
        )}
        <DropdownMenuSeparator />
        {/* Plain form (not a DropdownMenuItem) so sign-out still works as a
            real POST if client-side event handling ever fails. */}
        <form action={signOutAction}>
          <button
            type="submit"
            className="flex w-full cursor-default items-center pointer-coarse:min-h-11 rounded-md px-1.5 py-1 text-left text-sm outline-hidden hover:bg-accent hover:text-accent-foreground"
          >
            Keluar
          </button>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
