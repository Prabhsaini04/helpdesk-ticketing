import { z } from "zod";
import { requireSessionUser } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/respond";
import { requireRole } from "@/lib/auth/authorize";
import { upsertRoutingRule, deleteRoutingRule } from "@/lib/services/routingRules";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({ technicianId: z.string().uuid() });

export async function PATCH(req: Request, ctx: RouteContext<"/api/admin/routing-rules/[id]">) {
  try {
    const user = await requireSessionUser();
    requireRole(user, ["ADMIN"]);
    const { id } = await ctx.params;
    const { technicianId } = patchSchema.parse(await req.json());
    const existing = await prisma.routingRule.findUniqueOrThrow({ where: { id } });
    const rule = await upsertRoutingRule(existing.category, technicianId, user.id);
    return Response.json({ rule });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/admin/routing-rules/[id]">) {
  try {
    const user = await requireSessionUser();
    requireRole(user, ["ADMIN"]);
    const { id } = await ctx.params;
    await deleteRoutingRule(id, user.id);
    return new Response(null, { status: 204 });
  } catch (err) {
    return errorResponse(err);
  }
}
