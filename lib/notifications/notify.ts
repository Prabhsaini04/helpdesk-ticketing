import { prisma } from "../prisma.ts";
import { sendDelegatedTeamsMessage } from "./graphChat.ts";
import { postTeamsWebhook } from "./teamsWebhook.ts";
import { sendGraphMail } from "./graphMail.ts";

/**
 * Orchestrates REQ-009/010/011's hybrid notification model. Every attempted
 * channel writes a NotificationLog row (success or failure) — ticket
 * creation and comment posting never fail or roll back because of a
 * notification-path failure (ENG-HLP-012/013 acceptance criteria).
 */

async function logAttempt(
  ticketId: string,
  event: string,
  channel: "TEAMS_DELEGATED_SYNC" | "TEAMS_WEBHOOK" | "GRAPH_MAIL_SEND" | "SMTP" | "CONSOLE_LOG_FALLBACK",
  recipientRef: string,
  success: boolean,
  errorDetail?: string,
) {
  await prisma.notificationLog.create({
    data: {
      ticketId,
      event,
      channel,
      recipientRef,
      outcome: success ? "SUCCESS" : "FAILURE",
      errorDetail: errorDetail ?? null,
    },
  });
}

export interface TicketForNotification {
  id: string;
  ticketNumber: string;
  category: string;
  urgency: string;
  linkedAsset?: { assetTag: string } | null;
}

function ticketUrl(ticketId: string): string {
  const base = process.env.AUTH_URL ?? "http://localhost:3000";
  return `${base}/tickets/${ticketId}`;
}

/** REQ-009: synchronous delegated Teams DM at ticket creation. Falls
 * through to the async chain (never a silent failure, never blocks ticket
 * creation) if the delegated call fails or no access token is available
 * (e.g. consent not yet granted — expected to be common, not rare, per the
 * implementation plan). */
export async function notifyTicketCreated(
  ticket: TicketForNotification,
  technician: { entraUserId: string; email: string } | null,
  accessToken: string | null,
): Promise<void> {
  if (!technician) return; // unassigned — nothing to notify yet

  const html = `New ticket <b>${ticket.ticketNumber}</b> (${ticket.category}, urgency ${ticket.urgency})${
    ticket.linkedAsset ? ` — asset ${ticket.linkedAsset.assetTag}` : ""
  }. <a href="${ticketUrl(ticket.id)}">Open ticket</a>`;

  if (accessToken) {
    const result = await sendDelegatedTeamsMessage(accessToken, technician.entraUserId, html);
    await logAttempt(ticket.id, "TICKET_CREATED", "TEAMS_DELEGATED_SYNC", technician.email, result.success, result.errorDetail);
    if (result.success) return;
  } else {
    await logAttempt(ticket.id, "TICKET_CREATED", "TEAMS_DELEGATED_SYNC", technician.email, false, "no_access_token");
  }

  await notifyAsync(ticket.id, "TICKET_CREATED", technician.email, `New ticket ${ticket.ticketNumber} assigned to you`, html);
}

/** REQ-010/011: async fallback chain for every later notification
 * (technician reply/resolution, waiting-on-user reopen). Order: Teams
 * webhook -> Graph Mail.Send (app-level) -> SMTP (NOT IMPLEMENTED this
 * pass, see README/handoff) -> console/log (so local dev never hard-fails
 * on missing mail config). */
export async function notifyAsync(
  ticketId: string,
  event: string,
  recipientEmail: string,
  title: string,
  html: string,
): Promise<void> {
  const webhookResult = await postTeamsWebhook(title, { Ticket: ticketId, Recipient: recipientEmail }, process.env.TEAMS_WEBHOOK_URL);
  await logAttempt(ticketId, event, "TEAMS_WEBHOOK", recipientEmail, webhookResult.success, webhookResult.errorDetail);
  if (webhookResult.success) return;

  const mailResult = await sendGraphMail(recipientEmail, title, html);
  await logAttempt(ticketId, event, "GRAPH_MAIL_SEND", recipientEmail, mailResult.success, mailResult.errorDetail);
  if (mailResult.success) return;

  // SMTP fallback is intentionally not implemented in this pass — see
  // handoff: next-auth's own nodemailer dependency is pinned to a version
  // range that is entirely within nodemailer's current CVE list, and SMTP
  // relay availability for this org is itself still UNKNOWN (Known issues
  // item 8). Graph Mail.Send and the console fallback below are fully
  // implemented and are what REQ-010 treats as the real default path.
  if (process.env.SMTP_HOST) {
    await logAttempt(ticketId, event, "SMTP", recipientEmail, false, "smtp_not_implemented");
  }

  console.log(`[notification fallback] ${event} -> ${recipientEmail}: ${title}`);
  await logAttempt(ticketId, event, "CONSOLE_LOG_FALLBACK", recipientEmail, true);
}
