import type { NextRequest } from "next/server";
import { requireSessionUser } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/respond";
import { requireRole } from "@/lib/auth/authorize";
import { exportAssetsCsv } from "@/lib/services/assetCsv";

export async function GET(request: NextRequest) {
  try {
    const user = await requireSessionUser();
    requireRole(user, ["ADMIN"]);

    const { searchParams } = request.nextUrl;
    const csv = await exportAssetsCsv({
      status: searchParams.get("status") ?? undefined,
      category: searchParams.get("category") ?? undefined,
      q: searchParams.get("q") ?? undefined,
    });
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="assets-export.csv"`,
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
