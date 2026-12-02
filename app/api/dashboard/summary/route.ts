import { requireSessionUser } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/respond";
import { requireRole } from "@/lib/auth/authorize";
import { getDashboardSummary, getTicketsByCategory, getResolvedTrend } from "@/lib/services/dashboard";

export async function GET() {
  try {
    const user = await requireSessionUser();
    requireRole(user, ["ADMIN"]);
    const [summary, byCategory, resolvedTrend] = await Promise.all([
      getDashboardSummary(),
      getTicketsByCategory(),
      getResolvedTrend(),
    ]);
    return Response.json({ summary, byCategory, resolvedTrend });
  } catch (err) {
    return errorResponse(err);
  }
}
