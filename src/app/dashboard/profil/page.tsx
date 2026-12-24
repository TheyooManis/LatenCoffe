import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { auth } from "@/features/auth/auth";
import { ChangePasswordForm } from "@/features/auth/components/change-password-form";

export const metadata: Metadata = { title: "Profil | Laten Coffee Shop" };

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user) redirect("/");
  const { name, email, role } = session.user;

  return (
    <div className="max-w-xl space-y-6">
      <h1 className="font-display text-3xl">Profil</h1>

      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-muted-foreground">Nama</dt>
        <dd className="font-medium">{name}</dd>
        <dt className="text-muted-foreground">Email</dt>
        <dd className="font-medium break-all">{email}</dd>
        <dt className="text-muted-foreground">Peran</dt>
        <dd className="font-medium">{role === "OWNER" ? "Owner" : "Kasir"}</dd>
      </dl>

      <Card>
        <CardHeader>
          <CardTitle>Ganti kata sandi</CardTitle>
        </CardHeader>
        <CardContent>
          <ChangePasswordForm email={email ?? ""} />
        </CardContent>
      </Card>
    </div>
  );
}
