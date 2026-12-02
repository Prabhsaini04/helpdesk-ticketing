import { requireSessionUser } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/respond";
import { requireRole, canViewAsset, ForbiddenError } from "@/lib/auth/authorize";
import { getAssetById, updateAsset } from "@/lib/services/assets";
import { updateAssetSchema } from "@/lib/validation/assets";

export async function GET(_req: Request, ctx: RouteContext<"/api/assets/[id]">) {
  try {
    const user = await requireSessionUser();
    const { id } = await ctx.params;
    const asset = await getAssetById(id);
    if (!asset) return Response.json({ error: "Not found" }, { status: 404 });
    if (!canViewAsset(user, asset)) throw new ForbiddenError();
    return Response.json({ asset });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PATCH(req: Request, ctx: RouteContext<"/api/assets/[id]">) {
  try {
    const user = await requireSessionUser();
    requireRole(user, ["ADMIN"]);
    const { id } = await ctx.params;
    const body = await req.json();
    const input = updateAssetSchema.parse(body);
    const asset = await updateAsset(id, input, user.id);
    return Response.json({ asset });
  } catch (err) {
    return errorResponse(err);
  }
}
