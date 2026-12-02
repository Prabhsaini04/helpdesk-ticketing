import { prisma } from "../prisma.ts";
import { commentVisibilityWhere, canPostInternalNote, type SessionUser } from "../auth/authorize.ts";
import { notifyAsync } from "../notifications/notify.ts";
import type { Prisma } from "@prisma/client";

/** REQ-014 security NFR: Employees never receive INTERNAL rows — filtered
 * in the Prisma query itself, not after fetch. */
export async function listComments(ticketId: string, user: SessionUser) {
  const where: Prisma.CommentWhereInput = { ticketId, ...commentVisibilityWhere(user) };
  return prisma.comment.findMany({
    where,
    include: { author: { select: { id: true, fullName: true, role: true } }, attachments: true },
    orderBy: { createdAt: "asc" },
  });
}

export class ForbiddenCommentError extends Error {}

export interface CreateCommentInput {
  body: string;
  visibility: "PUBLIC" | "INTERNAL";
}

function ticketUrl(ticketId: string): string {
  const base = process.env.AUTH_URL ?? "http://localhost:3000";
  return `${base}/tickets/${ticketId}`;
}

/**
 * Posts a comment, then applies REQ-012's Waiting-on-User auto-reopen rule
 * and REQ-011's requester-facing notification — both are evaluated here,
 * not left to the caller, since they are specific to "a Public Reply was
 * just posted," not a general-purpose comment helper.
 */
export async function createComment(ticketId: string, author: SessionUser, input: CreateCommentInput) {
  if (input.visibility === "INTERNAL" && !canPostInternalNote(author)) {
    throw new ForbiddenCommentError("Employees may only post Public Replies");
  }

  const ticket = await prisma.ticket.findUniqueOrThrow({
    where: { id: ticketId },
    include: { assignedTechnician: true, requester: true },
  });

  const comment = await prisma.comment.create({
    data: {
      ticketId,
      authorId: author.id,
      body: input.body,
      visibility: input.visibility,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: author.id,
      action: "COMMENT_POSTED",
      entityType: "Comment",
      entityId: comment.id,
      afterJson: { ticketId, visibility: comment.visibility },
      outcome: "SUCCESS",
    },
  });

  const isRequesterReply =
    input.visibility === "PUBLIC" && author.id === ticket.requesterId;
  const isTechnicianOrAdminPublicReply =
    input.visibility === "PUBLIC" && author.id !== ticket.requesterId;

  // REQ-012: only the requester's own Public Reply while Waiting on User
  // triggers the auto-reopen; a Technician/Admin reply or Internal Note
  // during that state leaves status unchanged.
  if (isRequesterReply && ticket.status === "WAITING_ON_USER") {
    await prisma.ticket.update({ where: { id: ticketId }, data: { status: "IN_PROGRESS" } });
    await prisma.auditLog.create({
      data: {
        actorId: author.id,
        action: "TICKET_STATUS_CHANGED",
        entityType: "Ticket",
        entityId: ticketId,
        beforeJson: { status: "WAITING_ON_USER" },
        afterJson: { status: "IN_PROGRESS" },
        outcome: "SUCCESS",
      },
    });
    if (ticket.assignedTechnician) {
      await notifyAsync(
        ticketId,
        "WAITING_ON_USER_REOPEN",
        ticket.assignedTechnician.email,
        `Ticket ${ticket.ticketNumber} reopened by requester`,
        `The requester replied on <a href="${ticketUrl(ticketId)}">${ticket.ticketNumber}</a>, moving it back to In Progress.`,
      );
    }
  }

  // REQ-011: technician/admin Public Reply notifies the requester.
  if (isTechnicianOrAdminPublicReply) {
    await notifyAsync(
      ticketId,
      "PUBLIC_REPLY",
      ticket.requester.email,
      `New reply on ticket ${ticket.ticketNumber}`,
      `A technician replied on <a href="${ticketUrl(ticketId)}">${ticket.ticketNumber}</a>.`,
    );
  }

  return comment;
}
