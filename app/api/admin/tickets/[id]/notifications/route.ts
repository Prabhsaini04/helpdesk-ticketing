import { requireSessionUser } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/respond";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";

export async function GET(_req: Request, ctx: RouteContext<"/api/admin/tickets/[id]/notifications">) {
  try {
    const user = await requireSessionUser();
    requireRole(user, ["ADMIN"]);
    const { id } = await ctx.params;
    const logs = await prisma.notificationLog.findMany({
      where: { ticketId: id },
      orderBy: { attemptedAt: "asc" },
    });
    return Response.json({ logs });
  } catch (err) {
    return errorResponse(err);
  }
}
