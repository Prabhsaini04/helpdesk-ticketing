import { requireSessionUser } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/respond";
import { canViewTicket } from "@/lib/auth/authorize";
import { getTicketById } from "@/lib/services/tickets";
import { listComments, createComment, ForbiddenCommentError } from "@/lib/services/comments";
import { createCommentSchema } from "@/lib/validation/comments";

export async function GET(_req: Request, ctx: RouteContext<"/api/tickets/[id]/comments">) {
  try {
    const user = await requireSessionUser();
    const { id } = await ctx.params;
    const ticket = await getTicketById(id);
    if (!ticket || !canViewTicket(user, ticket)) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }
    const comments = await listComments(id, user);
    return Response.json({ comments });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: Request, ctx: RouteContext<"/api/tickets/[id]/comments">) {
  try {
    const user = await requireSessionUser();
    const { id } = await ctx.params;
    const ticket = await getTicketById(id);
    if (!ticket || !canViewTicket(user, ticket)) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }
    const input = createCommentSchema.parse(await req.json());
    const comment = await createComment(id, user, input);
    return Response.json({ comment }, { status: 201 });
  } catch (err) {
    if (err instanceof ForbiddenCommentError) {
      return Response.json({ error: err.message }, { status: 403 });
    }
    return errorResponse(err);
  }
}
