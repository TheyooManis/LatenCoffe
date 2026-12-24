"use server";

import bcrypt from "bcryptjs";
import { requireUser } from "@/features/auth/guards";
import {
  MAX_PASSWORD_BYTES,
  MIN_PASSWORD_LENGTH,
} from "@/features/auth/password";
import { runAction, UserError } from "@/lib/action-result";
import { prisma } from "@/lib/prisma";

/** Always changes the signed-in account; no user id is accepted from outside. */
export async function changePassword(formData: FormData) {
  return runAction(async () => {
    const session = await requireUser();
    const current = String(formData.get("currentPassword") ?? "");
    const next = String(formData.get("newPassword") ?? "");

    if (next.length < MIN_PASSWORD_LENGTH) {
      throw new UserError(
        `Kata sandi baru minimal ${MIN_PASSWORD_LENGTH} karakter.`,
      );
    }
    if (Buffer.byteLength(next) > MAX_PASSWORD_BYTES) {
      throw new UserError("Kata sandi baru terlalu panjang.");
    }
    if (next !== String(formData.get("confirmPassword") ?? "")) {
      throw new UserError("Ulangi kata sandi baru dengan tulisan yang sama.");
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { passwordHash: true },
    });
    if (!user || !(await bcrypt.compare(current, user.passwordHash))) {
      throw new UserError("Kata sandi saat ini salah.");
    }
    if (next === current) {
      throw new UserError("Kata sandi baru harus berbeda dari yang lama.");
    }

    await prisma.user.update({
      where: { id: session.user.id },
      data: { passwordHash: await bcrypt.hash(next, 10) },
    });
  });
}
