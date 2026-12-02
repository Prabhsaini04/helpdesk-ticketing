import { requireSessionUser } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/respond";
import { canViewTicket, isTechnicianOrAdmin } from "@/lib/auth/authorize";
import { getTicketById } from "@/lib/services/tickets";
import { getAttachmentForDownload, readAttachmentFile } from "@/lib/services/attachments";

/** The only way to retrieve an attachment file — re-checks the requesting
 * session's authorization against the parent ticket's visibility rules
 * (same row-level check as REQ-014/015) before streaming, never a static/
 * public file path (threat model Information Disclosure finding). */
export async function GET(_req: Request, ctx: RouteContext<"/api/attachments/[id]/download">) {
  try {
    const user = await requireSessionUser();
    const { id } = await ctx.params;

    const found = await getAttachmentForDownload(id);
    if (!found || !found.ticketId) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }
    const { attachment, ticketId } = found;
    if (!attachment) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }

    const ticket = await getTicketById(ticketId);
    if (!ticket || !canViewTicket(user, ticket)) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }
    // An attachment on an Internal Note is never reachable by an Employee,
    // even if they can otherwise view the ticket.
    if (attachment.comment.visibility === "INTERNAL" && !isTechnicianOrAdmin(user)) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }

    const buffer = await readAttachmentFile(attachment.storedFilename);
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": attachment.mimeType,
        "Content-Disposition": `attachment; filename="${encodeURIComponent(attachment.originalFilename)}"`,
        "Content-Length": String(attachment.sizeBytes),
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
