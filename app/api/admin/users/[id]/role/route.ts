import { z } from "zod";
import { requireSessionUser } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/respond";
import { requireRole } from "@/lib/auth/authorize";
import { changeUserRole } from "@/lib/services/users";

const bodySchema = z.object({ role: z.enum(["EMPLOYEE", "TECHNICIAN", "ADMIN"]) });

export async function PATCH(req: Request, ctx: RouteContext<"/api/admin/users/[id]/role">) {
  try {
    const user = await requireSessionUser();
    requireRole(user, ["ADMIN"]);
    const { id } = await ctx.params;
    const { role } = bodySchema.parse(await req.json());
    const updated = await changeUserRole(id, role, user.id);
    return Response.json({ user: updated });
  } catch (err) {
    return errorResponse(err);
  }
}
