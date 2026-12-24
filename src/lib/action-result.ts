/**
 * Result envelope for Server Actions.
 *
 * In production React replaces the message of anything a Server Action throws
 * with a generic English sentence, so messages meant for the user have to
 * travel as return values instead.
 */
export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/** An expected failure whose message is safe and useful to show to the user. */
export class UserError extends Error {}

export async function runAction<T>(
  work: () => Promise<T>,
): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await work() };
  } catch (error) {
    if (error instanceof UserError) return { ok: false, error: error.message };
    // Bugs and outages (and Next's own redirect signals) stay exceptions.
    throw error;
  }
}
