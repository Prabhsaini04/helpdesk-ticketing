import { requireSessionUser } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/respond";
import { requireRole } from "@/lib/auth/authorize";
import { reassignTicket } from "@/lib/services/tickets";
import { reassignSchema } from "@/lib/validation/tickets";

export async function PATCH(req: Request, ctx: RouteContext<"/api/tickets/[id]/reassign">) {
  try {
    const user = await requireSessionUser();
    requireRole(user, ["TECHNICIAN", "ADMIN"]);
    const { id } = await ctx.params;
    const { technicianId } = reassignSchema.parse(await req.json());
    const ticket = await reassignTicket(id, technicianId, user.id);
    return Response.json({ ticket });
  } catch (err) {
    return errorResponse(err);
  }
}
