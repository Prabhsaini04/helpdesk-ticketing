import { requireSessionUser } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/respond";
import { canViewTicket } from "@/lib/auth/authorize";
import { getTicketById } from "@/lib/services/tickets";
import { prisma } from "@/lib/prisma";
import { createAttachments, AttachmentValidationError } from "@/lib/services/attachments";

export async function POST(req: Request, ctx: RouteContext<"/api/tickets/[id]/comments/[commentId]/attachments">) {
  try {
    const user = await requireSessionUser();
    const { id, commentId } = await ctx.params;
    const ticket = await getTicketById(id);
    if (!ticket || !canViewTicket(user, ticket)) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }
    const comment = await prisma.comment.findUnique({ where: { id: commentId } });
    if (!comment || comment.ticketId !== id || comment.authorId !== user.id) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }

    const formData = await req.formData();
    const files = formData.getAll("files").filter((f): f is File => f instanceof File);
    if (files.length === 0) {
      return Response.json({ error: "No files provided" }, { status: 400 });
    }

    const attachments = await createAttachments(commentId, files, user.id);
    return Response.json({ attachments }, { status: 201 });
  } catch (err) {
    if (err instanceof AttachmentValidationError) {
      return Response.json({ error: err.message }, { status: 400 });
    }
    return errorResponse(err);
  }
}
