import { requireSessionUser } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/respond";
import { requireRole } from "@/lib/auth/authorize";
import { listUsers } from "@/lib/services/users";

export async function GET() {
  try {
    const user = await requireSessionUser();
    requireRole(user, ["ADMIN"]);
    const users = await listUsers();
    return Response.json({ users });
  } catch (err) {
    return errorResponse(err);
  }
}
