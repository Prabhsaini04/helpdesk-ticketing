import type { NextRequest } from "next/server";
import { requireSessionUser } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/respond";
import { requireRole } from "@/lib/auth/authorize";
import { listAssets, createAsset, DuplicateAssetTagError } from "@/lib/services/assets";
import { createAssetSchema } from "@/lib/validation/assets";

export async function GET(request: NextRequest) {
  try {
    const user = await requireSessionUser();
    requireRole(user, ["TECHNICIAN", "ADMIN"]);

    const { searchParams } = request.nextUrl;
    const assets = await listAssets({
      status: searchParams.get("status") ?? undefined,
      category: searchParams.get("category") ?? undefined,
      q: searchParams.get("q") ?? undefined,
    });
    return Response.json({ assets });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireSessionUser();
    requireRole(user, ["ADMIN"]);

    const body = await request.json();
    const input = createAssetSchema.parse(body);
    const asset = await createAsset(input, user.id);
    return Response.json({ asset }, { status: 201 });
  } catch (err) {
    if (err instanceof DuplicateAssetTagError) {
      return Response.json({ error: err.message }, { status: 409 });
    }
    return errorResponse(err);
  }
}
