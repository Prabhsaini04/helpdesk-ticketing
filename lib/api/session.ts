import { auth } from "../../auth.ts";
import type { SessionUser } from "../auth/authorize.ts";

/** Re-derives the session user server-side for a Route Handler — never
 * trust a client-supplied identity/role field (threat model Tampering/
 * Elevation-of-Privilege findings). */
export async function requireSessionUser(): Promise<SessionUser> {
  const session = await auth();
  if (!session?.user) {
    throw new UnauthenticatedError();
  }
  return { id: session.user.id, role: session.user.role, email: session.user.email };
}

export class UnauthenticatedError extends Error {}
