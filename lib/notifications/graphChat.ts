/**
 * Synchronous delegated Teams 1:1 message at ticket creation (REQ-009,
 * ADR-HLP-002). Uses the submitting employee's own already-authenticated
 * delegated access token — Chat.Create + ChatMessage.Send, minimum scopes
 * only, invoked only within that employee's own in-request flow. Never
 * retried, never persisted, never refreshed in the background: a failure
 * here is reported to the caller, which falls through to the async
 * fallback chain (ENG-HLP-013) — it must never block ticket creation.
 */
export interface DelegatedTeamsMessageResult {
  success: boolean;
  errorDetail?: string;
}

const GRAPH_BASE = "https://graph.microsoft.com/v1.0";

export async function sendDelegatedTeamsMessage(
  accessToken: string,
  recipientUserId: string,
  messageHtml: string,
): Promise<DelegatedTeamsMessageResult> {
  try {
    const chatRes = await fetch(`${GRAPH_BASE}/chats`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chatType: "oneOnOne",
        members: [
          {
            "@odata.type": "#microsoft.graph.aadUserConversationMember",
            roles: ["owner"],
            "user@odata.bind": `https://graph.microsoft.com/v1.0/users('${recipientUserId}')`,
          },
        ],
      }),
    });

    if (chatRes.status === 401 || chatRes.status === 403) {
      return { success: false, errorDetail: "consent_required" };
    }
    if (!chatRes.ok) {
      return { success: false, errorDetail: `chat_create_failed_${chatRes.status}` };
    }
    const chat = (await chatRes.json()) as { id: string };

    const messageRes = await fetch(`${GRAPH_BASE}/chats/${chat.id}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ body: { contentType: "html", content: messageHtml } }),
    });

    if (!messageRes.ok) {
      return { success: false, errorDetail: `message_send_failed_${messageRes.status}` };
    }
    return { success: true };
  } catch (err) {
    return { success: false, errorDetail: err instanceof Error ? err.message : "unknown_error" };
  }
}
