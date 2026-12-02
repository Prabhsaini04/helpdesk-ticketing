import { prisma } from "../prisma.ts";
import { ticketScopeWhere, type SessionUser } from "../auth/authorize.ts";
import { resolveRoutingTechnician } from "./routingRules.ts";
import { notifyAsync } from "../notifications/notify.ts";
import type { Prisma } from "@prisma/client";

export interface CreateTicketInput {
  title: string;
  description: string;
  category: string;
  urgency: string;
  linkedAssetId?: string | null;
}

/**
 * Creates a ticket with a DB-sequence-backed ticket number read inside the
 * same transaction as the insert (ENG-HLP-010) — never an app-level "read
 * max, add 1", which is a known race condition under concurrent
 * submission.
 */
export async function createTicket(input: CreateTicketInput, requesterId: string) {
  const technician = await resolveRoutingTechnician(input.category);

  return prisma.$transaction(async (tx) => {
    const seq = await tx.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('ticket_number_seq')`;
    const ticketNumber = `OES-${seq[0].nextval.toString()}`;

    const ticket = await tx.ticket.create({
      data: {
        ticketNumber,
        title: input.title,
        description: input.description,
        category: input.category as Prisma.TicketCreateInput["category"],
        urgency: input.urgency as Prisma.TicketCreateInput["urgency"],
        requesterId,
        linkedAssetId: input.linkedAssetId ?? null,
        assignedTechnicianId: technician?.id ?? null,
      },
      include: { linkedAsset: true },
    });

    await tx.auditLog.create({
      data: {
        actorId: requesterId,
        action: "TICKET_CREATED",
        entityType: "Ticket",
        entityId: ticket.id,
        afterJson: { ticketNumber: ticket.ticketNumber, category: ticket.category, assignedTechnicianId: ticket.assignedTechnicianId },
        outcome: "SUCCESS",
      },
    });

    return { ticket, technician };
  });
}

export interface TicketFilters {
  status?: string;
  category?: string;
  urgency?: string;
  assignedTechnicianId?: string;
  q?: string;
}

/** REQ-015: queue filtering + search, role-scoped server-side regardless of
 * any client-supplied filter (an Employee's query is always forced to
 * their own tickets — threat model's "search is a common place where
 * authorization is forgotten" finding). */
export async function listTickets(filters: TicketFilters, user: SessionUser) {
  const where: Prisma.TicketWhereInput = { ...ticketScopeWhere(user) };
  if (filters.status) where.status = filters.status as Prisma.EnumTicketStatusFilter["equals"];
  if (filters.category) where.category = filters.category as Prisma.EnumTicketCategoryFilter["equals"];
  if (filters.urgency) where.urgency = filters.urgency as Prisma.EnumUrgencyFilter["equals"];
  if (filters.assignedTechnicianId) where.assignedTechnicianId = filters.assignedTechnicianId;
  if (filters.q) {
    where.OR = [
      { ticketNumber: { contains: filters.q, mode: "insensitive" } },
      { title: { contains: filters.q, mode: "insensitive" } },
      { linkedAsset: { assetTag: { contains: filters.q, mode: "insensitive" } } },
    ];
  }

  return prisma.ticket.findMany({
    where,
    include: {
      requester: { select: { id: true, fullName: true, department: true } },
      assignedTechnician: { select: { id: true, fullName: true } },
      linkedAsset: { select: { assetTag: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

/** REQ-013: unified ticket context (requester department + linked asset
 * detail) alongside the ticket. Row-level scoping is the caller's
 * responsibility (canViewTicket) — this function itself doesn't filter by
 * requester, since an Employee's 403/404 needs to happen before this call
 * even runs for routes that must not leak a detail response at all. */
export async function getTicketById(id: string) {
  return prisma.ticket.findUnique({
    where: { id },
    include: {
      requester: { select: { id: true, fullName: true, email: true, department: true } },
      assignedTechnician: { select: { id: true, fullName: true, email: true, entraUserId: true } },
      linkedAsset: true,
    },
  });
}

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  OPEN: ["IN_PROGRESS", "RESOLVED"],
  IN_PROGRESS: ["WAITING_ON_USER", "RESOLVED"],
  WAITING_ON_USER: ["RESOLVED"], // IN_PROGRESS from here only via the system auto-reopen (comments route)
  RESOLVED: ["CLOSED"],
  CLOSED: [],
};

export class InvalidTransitionError extends Error {}

export async function updateTicketStatus(id: string, nextStatus: string, actorId: string) {
  const { updated, requesterEmail, wasResolvedTransition } = await prisma.$transaction(async (tx) => {
    const ticket = await tx.ticket.findUniqueOrThrow({ where: { id }, include: { requester: true } });
    const allowed = ALLOWED_TRANSITIONS[ticket.status] ?? [];
    if (!allowed.includes(nextStatus)) {
      throw new InvalidTransitionError(`Cannot move ticket from ${ticket.status} to ${nextStatus}`);
    }

    const updatedTicket = await tx.ticket.update({
      where: { id },
      data: {
        status: nextStatus as Prisma.TicketUpdateInput["status"],
        resolvedAt: nextStatus === "RESOLVED" ? new Date() : ticket.resolvedAt,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId,
        action: "TICKET_STATUS_CHANGED",
        entityType: "Ticket",
        entityId: id,
        beforeJson: { status: ticket.status },
        afterJson: { status: updatedTicket.status },
        outcome: "SUCCESS",
      },
    });

    return {
      updated: updatedTicket,
      requesterEmail: ticket.requester.email,
      wasResolvedTransition: nextStatus === "RESOLVED",
    };
  });

  // REQ-011: marking a ticket Resolved notifies the requesting employee.
  // Runs outside the transaction (external HTTP calls + its own
  // NotificationLog writes) so a notification-path failure never rolls
  // back the status change itself.
  if (wasResolvedTransition) {
    const base = process.env.AUTH_URL ?? "http://localhost:3000";
    await notifyAsync(
      id,
      "RESOLVED",
      requesterEmail,
      `Ticket ${updated.ticketNumber} resolved`,
      `Your ticket has been marked Resolved. <a href="${base}/tickets/${id}">View ticket</a>`,
    );
  }

  return updated;
}

export async function reassignTicket(id: string, technicianId: string, actorId: string) {
  const before = await prisma.ticket.findUniqueOrThrow({ where: { id } });
  const updated = await prisma.ticket.update({
    where: { id },
    data: { assignedTechnicianId: technicianId },
  });
  await prisma.auditLog.create({
    data: {
      actorId,
      action: "TICKET_REASSIGNED",
      entityType: "Ticket",
      entityId: id,
      beforeJson: { assignedTechnicianId: before.assignedTechnicianId },
      afterJson: { assignedTechnicianId: updated.assignedTechnicianId },
      outcome: "SUCCESS",
    },
  });
  return updated;
}
