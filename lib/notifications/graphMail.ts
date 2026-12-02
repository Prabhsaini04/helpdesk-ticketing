import { getAppGraphToken } from "./graphAppToken.ts";

export interface GraphMailResult {
  success: boolean;
  errorDetail?: string;
}

/** App-level (client-credentials) Microsoft Graph Mail.Send — the default
 * async email path (REQ-010). */
export async function sendGraphMail(to: string, subject: string, html: string): Promise<GraphMailResult> {
  const token = await getAppGraphToken();
  if (!token) {
    return { success: false, errorDetail: "graph_mail_not_configured" };
  }
  const senderUpn = process.env.GRAPH_MAIL_SENDER_UPN;
  if (!senderUpn) {
    return { success: false, errorDetail: "sender_upn_not_configured" };
  }
  try {
    const res = await fetch(`https://graph.microsoft.com/v1.0/users/${senderUpn}/sendMail`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: {
          subject,
          body: { contentType: "HTML", content: html },
          toRecipients: [{ emailAddress: { address: to } }],
        },
      }),
    });
    if (!res.ok) {
      return { success: false, errorDetail: `graph_mail_failed_${res.status}` };
    }
    return { success: true };
  } catch (err) {
    return { success: false, errorDetail: err instanceof Error ? err.message : "unknown_error" };
  }
}
