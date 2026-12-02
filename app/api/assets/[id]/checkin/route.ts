import { z } from "zod";
import { requireSessionUser } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/respond";
import { requireRole } from "@/lib/auth/authorize";
import { checkinAsset } from "@/lib/services/assets";

const bodySchema = z.object({
  nextStatus: z.enum(["IN_STOCK", "UNDER_REPAIR", "RETIRED"]).optional(),
});

export async function POST(req: Request, ctx: RouteContext<"/api/assets/[id]/checkin">) {
  try {
    const user = await requireSessionUser();
    requireRole(user, ["ADMIN"]);
    const { id } = await ctx.params;
    const { nextStatus } = bodySchema.parse(await req.json().catch(() => ({})));
    const asset = await checkinAsset(id, user.id, nextStatus);
    return Response.json({ asset });
  } catch (err) {
    return errorResponse(err);
  }
}
