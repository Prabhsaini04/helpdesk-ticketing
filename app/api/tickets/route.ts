import type { NextRequest } from "next/server";
import { requireSessionUser } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/respond";
import { createTicket, listTickets } from "@/lib/services/tickets";
import { createTicketSchema, ticketQuerySchema } from "@/lib/validation/tickets";
import { notifyTicketCreated } from "@/lib/notifications/notify";
import { getDelegatedGraphAccessToken } from "@/lib/auth/graphToken";

export async function GET(request: NextRequest) {
  try {
    const user = await requireSessionUser();
    const rawParams = Object.fromEntries(
      [...request.nextUrl.searchParams].filter(([, value]) => value !== ""),
    );
    const query = ticketQuerySchema.parse(rawParams);
    const tickets = await listTickets(query, user);
    return Response.json({ tickets });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireSessionUser();
    const input = createTicketSchema.parse(await request.json());

    const { ticket, technician } = await createTicket(input, user.id);

    // REQ-009: synchronous delegated Teams DM, invoked within this same
    // request using the employee's own access token — never persisted or
    // refreshed in the background (ADR-HLP-002). A failure here (including
    // "no token yet" on a first-time consent) must never block ticket
    // creation, which has already succeeded above.
    const accessToken = await getDelegatedGraphAccessToken(request);
    await notifyTicketCreated(ticket, technician, accessToken);

    return Response.json({ ticket }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
