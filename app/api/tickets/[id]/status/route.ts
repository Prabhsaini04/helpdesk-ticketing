import { requireSessionUser } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/respond";
import { requireRole } from "@/lib/auth/authorize";
import { updateTicketStatus } from "@/lib/services/tickets";
import { statusUpdateSchema } from "@/lib/validation/tickets";

export async function PATCH(req: Request, ctx: RouteContext<"/api/tickets/[id]/status">) {
  try {
    const user = await requireSessionUser();
    requireRole(user, ["TECHNICIAN", "ADMIN"]);
    const { id } = await ctx.params;
    const { status } = statusUpdateSchema.parse(await req.json());
    const ticket = await updateTicketStatus(id, status, user.id);
    return Response.json({ ticket });
  } catch (err) {
    return errorResponse(err);
  }
}
