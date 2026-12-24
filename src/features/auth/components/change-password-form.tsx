"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changePassword } from "@/features/auth/actions";
import { MIN_PASSWORD_LENGTH } from "@/features/auth/password";
import { useServerActionToast } from "@/hooks/use-server-action-toast";

export function ChangePasswordForm({ email }: { email: string }) {
  const form = useRef<HTMLFormElement>(null);
  const [visible, setVisible] = useState(false);
  const { isPending, run } = useServerActionToast();
  const type = visible ? "text" : "password";

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    run(() => changePassword(formData), {
      successMessage: "Kata sandi diganti.",
      errorMessage: "Kata sandi gagal diganti. Coba lagi.",
      onSuccess: () => {
        form.current?.reset();
        setVisible(false);
      },
    });
  }

  return (
    <form ref={form} onSubmit={handleSubmit} className="space-y-4">
      {/* Tells password managers which account to update. */}
      <input type="hidden" name="username" autoComplete="username" value={email} readOnly />

      <div className="space-y-2">
        <Label htmlFor="currentPassword">Kata sandi saat ini</Label>
        <Input
          id="currentPassword"
          name="currentPassword"
          type={type}
          autoComplete="current-password"
          required
          className="h-11"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="newPassword">Kata sandi baru</Label>
        <Input
          id="newPassword"
          name="newPassword"
          type={type}
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          aria-describedby="password-hint"
          required
          className="h-11"
        />
        <p id="password-hint" className="text-sm text-muted-foreground">
          Minimal {MIN_PASSWORD_LENGTH} karakter.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirmPassword">Ulangi kata sandi baru</Label>
        <Input
          id="confirmPassword"
          name="confirmPassword"
          type={type}
          autoComplete="new-password"
          required
          className="h-11"
        />
      </div>

      <Label className="flex items-center gap-2.5 py-3 font-normal">
        <Checkbox checked={visible} onCheckedChange={setVisible} />
        Tampilkan kata sandi
      </Label>

      <Button type="submit" className="h-11 w-full sm:w-auto" disabled={isPending}>
        {isPending ? "Menyimpan..." : "Ganti kata sandi"}
      </Button>
    </form>
  );
}
