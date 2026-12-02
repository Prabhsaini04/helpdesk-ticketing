import { requireSessionUser } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/respond";
import { requireRole } from "@/lib/auth/authorize";
import { listTechniciansAndAdmins } from "@/lib/services/users";

/** Technician/Admin-only: feeds the reassign dropdown. Not the full user
 * list (that's Admin-only, see /api/admin/users). */
export async function GET() {
  try {
    const user = await requireSessionUser();
    requireRole(user, ["TECHNICIAN", "ADMIN"]);
    const technicians = await listTechniciansAndAdmins();
    return Response.json({ technicians });
  } catch (err) {
    return errorResponse(err);
  }
}
