import { requireSessionUser } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/respond";
import { requireRole } from "@/lib/auth/authorize";
import { importAssetsCsv } from "@/lib/services/assetCsv";

export async function POST(request: Request) {
  try {
    const user = await requireSessionUser();
    requireRole(user, ["ADMIN"]);

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return Response.json({ error: "file field is required (multipart/form-data)" }, { status: 400 });
    }
    const text = await file.text();
    const summary = await importAssetsCsv(text, user.id);
    return Response.json(summary);
  } catch (err) {
    return errorResponse(err);
  }
}
