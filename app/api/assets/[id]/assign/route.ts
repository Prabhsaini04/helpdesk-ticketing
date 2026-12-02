import { requireSessionUser } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/respond";
import { requireRole } from "@/lib/auth/authorize";
import { assignAsset, AssetNotAvailableError, UserNotFoundError } from "@/lib/services/assets";
import { assignAssetSchema } from "@/lib/validation/assets";

export async function POST(req: Request, ctx: RouteContext<"/api/assets/[id]/assign">) {
  try {
    const user = await requireSessionUser();
    requireRole(user, ["ADMIN"]);
    const { id } = await ctx.params;
    const { userEmail } = assignAssetSchema.parse(await req.json());
    const asset = await assignAsset(id, userEmail, user.id);
    return Response.json({ asset });
  } catch (err) {
    if (err instanceof AssetNotAvailableError || err instanceof UserNotFoundError) {
      return Response.json({ error: err.message }, { status: 409 });
    }
    return errorResponse(err);
  }
}
