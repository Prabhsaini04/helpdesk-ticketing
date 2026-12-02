import { requireSessionUser } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/respond";
import { requireRole } from "@/lib/auth/authorize";
import { listRoutingRules, upsertRoutingRule } from "@/lib/services/routingRules";
import { upsertRoutingRuleSchema } from "@/lib/validation/routingRules";

export async function GET() {
  try {
    const user = await requireSessionUser();
    requireRole(user, ["ADMIN"]);
    const rules = await listRoutingRules();
    return Response.json({ rules });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireSessionUser();
    requireRole(user, ["ADMIN"]);
    const { category, technicianId } = upsertRoutingRuleSchema.parse(await req.json());
    const rule = await upsertRoutingRule(category, technicianId, user.id);
    return Response.json({ rule }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
