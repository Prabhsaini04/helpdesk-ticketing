import type { Role } from "@prisma/client";
import type { Prisma } from "@prisma/client";

/**
 * Shared role/ownership authorization helpers (ENG-HLP-005). Every route
 * that reads or mutates Ticket/Comment/Asset data must go through one of
 * these rather than re-deriving the rule inline — this is the single place
 * REQ-014/015's "enforced server-side, in the query itself" requirement is
 * implemented, not left to per-route discipline.
 */

export class ForbiddenError extends Error {
  constructor(message = "Forbidden") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export interface SessionUser {
  id: string;
  role: Role;
  email: string;
}

export function requireRole(user: SessionUser | null | undefined, allowed: Role[]): SessionUser {
  if (!user) throw new ForbiddenError("Not authenticated");
  if (!allowed.includes(user.role)) throw new ForbiddenError(`Requires role: ${allowed.join(", ")}`);
  return user;
}

export function isTechnicianOrAdmin(user: SessionUser): boolean {
  return user.role === "TECHNICIAN" || user.role === "ADMIN";
}

/**
 * Prisma `where` fragment scoping a Ticket query to what `user` may see.
 * Employees are forced to their own requested tickets regardless of any
 * client-supplied filter; Technician/Admin see everything (role-scoped,
 * not ownership-scoped) — this is the single-tenant analogue of
 * tenant-scoping (see prisma/schema.prisma header note).
 */
export function ticketScopeWhere(user: SessionUser): Prisma.TicketWhereInput {
  if (user.role === "EMPLOYEE") {
    return { requesterId: user.id };
  }
  return {};
}

/** True if `user` may view the full detail of `ticket` (not just the list). */
export function canViewTicket(
  user: SessionUser,
  ticket: { requesterId: string },
): boolean {
  if (isTechnicianOrAdmin(user)) return true;
  return ticket.requesterId === user.id;
}

/**
 * Prisma `where` fragment for Comment visibility: Employees never receive
 * INTERNAL rows, enforced in the query itself (REQ-014 security NFR), not
 * filtered from the response after fetch.
 */
export function commentVisibilityWhere(user: SessionUser): Prisma.CommentWhereInput {
  if (user.role === "EMPLOYEE") {
    return { visibility: "PUBLIC" };
  }
  return {};
}

/** True if `user` may post an Internal Note (Technician/Admin only). */
export function canPostInternalNote(user: SessionUser): boolean {
  return isTechnicianOrAdmin(user);
}

/** True if `user` may view this asset's detail (own-custody Employee, or Technician/Admin). */
export function canViewAsset(
  user: SessionUser,
  asset: { currentCustodianId: string | null },
): boolean {
  if (isTechnicianOrAdmin(user)) return true;
  return asset.currentCustodianId === user.id;
}
