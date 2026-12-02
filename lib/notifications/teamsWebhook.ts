export interface TeamsWebhookResult {
  success: boolean;
  errorDetail?: string;
}

/** Posts an Adaptive Card to the #it-support-alerts Teams Incoming Webhook
 * (REQ-010 fallback). The webhook URL is a bearer-style secret, sourced
 * only from .env — never hardcoded, never logged. */
export async function postTeamsWebhook(title: string, facts: Record<string, string>, url?: string): Promise<TeamsWebhookResult> {
  const webhookUrl = url ?? process.env.TEAMS_WEBHOOK_URL;
  if (!webhookUrl) {
    return { success: false, errorDetail: "webhook_not_configured" };
  }
  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "message",
        attachments: [
          {
            contentType: "application/vnd.microsoft.card.adaptive",
            content: {
              $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
              type: "AdaptiveCard",
              version: "1.4",
              body: [
                { type: "TextBlock", text: title, weight: "Bolder", size: "Medium" },
                {
                  type: "FactSet",
                  facts: Object.entries(facts).map(([key, value]) => ({ title: key, value })),
                },
              ],
            },
          },
        ],
      }),
    });
    if (!res.ok) {
      return { success: false, errorDetail: `webhook_failed_${res.status}` };
    }
    return { success: true };
  } catch (err) {
    return { success: false, errorDetail: err instanceof Error ? err.message : "unknown_error" };
  }
}
