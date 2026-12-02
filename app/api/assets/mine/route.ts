import { requireSessionUser } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/respond";
import { listMyAssets } from "@/lib/services/assets";

/** Feeds the ticket form's asset dropdown (REQ-007) — scoped to the
 * session's own user id server-side, never a client-supplied id. */
export async function GET() {
  try {
    const user = await requireSessionUser();
    const assets = await listMyAssets(user.id);
    return Response.json({ assets });
  } catch (err) {
    return errorResponse(err);
  }
}
