import { requireSessionUser } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/respond";
import { canViewTicket } from "@/lib/auth/authorize";
import { getTicketById } from "@/lib/services/tickets";

export async function GET(_req: Request, ctx: RouteContext<"/api/tickets/[id]">) {
  try {
    const user = await requireSessionUser();
    const { id } = await ctx.params;
    const ticket = await getTicketById(id);
    // Not-found, not a 403, for a ticket that doesn't exist OR isn't the
    // requester's own — avoids confirming a ticket id's existence to a
    // user who isn't entitled to see it (threat model Information
    // Disclosure finding).
    if (!ticket || !canViewTicket(user, ticket)) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }
    return Response.json({ ticket });
  } catch (err) {
    return errorResponse(err);
  }
}
