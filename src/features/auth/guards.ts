import { UserError } from "@/lib/action-result";
import { auth } from "@/features/auth/auth";
import type { Session } from "next-auth";

/**
 * Server Actions compile to public POST endpoints, so every mutating action
 * must re-check the session itself — the proxy's route matcher does not cover
 * them.
 */
export async function requireUser(): Promise<Session> {
  const session = await auth();
  if (!session?.user) {
    throw new UserError("Anda harus masuk terlebih dahulu.");
  }
  return session;
}

export async function requireOwner(): Promise<Session> {
  const session = await requireUser();
  if (session.user.role !== "OWNER") {
    throw new UserError("Hanya owner yang dapat melakukan tindakan ini.");
  }
  return session;
}
