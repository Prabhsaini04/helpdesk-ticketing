import { ForbiddenError } from "../auth/authorize.ts";
import { UnauthenticatedError } from "./session.ts";

/** Maps a thrown error from a Route Handler to the right HTTP status,
 * without leaking internal error details for unexpected failures. */
export function errorResponse(err: unknown): Response {
  if (err instanceof UnauthenticatedError) {
    return Response.json({ error: "Not authenticated" }, { status: 401 });
  }
  if (err instanceof ForbiddenError) {
    return Response.json({ error: err.message }, { status: 403 });
  }
  if (err && typeof err === "object" && "name" in err) {
    const name = (err as { name: string }).name;
    if (name === "ZodError") {
      return Response.json(
        { error: "Invalid input", details: (err as unknown as { issues: unknown }).issues },
        { status: 400 },
      );
    }
    if (name === "DuplicateAssetTagError" || name === "AssetNotAvailableError" || name === "InvalidTransitionError") {
      return Response.json({ error: (err as Error).message }, { status: 409 });
    }
  }
  if (err instanceof Error && err.message.includes("No record")) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  console.error(err);
  return Response.json({ error: "Internal error" }, { status: 500 });
}
