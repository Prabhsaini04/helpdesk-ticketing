/**
 * App-level (client-credentials) Microsoft Graph token for the async
 * Mail.Send path (REQ-010). In-memory cache only — never persisted to
 * disk/DB, refreshed on demand when expired.
 */
let cached: { token: string; expiresAt: number } | null = null;

export async function getAppGraphToken(): Promise<string | null> {
  if (cached && cached.expiresAt > Date.now() + 30_000) {
    return cached.token;
  }

  const tenantId = process.env.GRAPH_MAIL_TENANT_ID;
  const clientId = process.env.GRAPH_MAIL_CLIENT_ID;
  const clientSecret = process.env.GRAPH_MAIL_CLIENT_SECRET;
  if (!tenantId || !clientId || !clientSecret) return null;

  try {
    const res = await fetch(`https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        scope: "https://graph.microsoft.com/.default",
        grant_type: "client_credentials",
      }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { access_token: string; expires_in: number };
    cached = { token: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
    return cached.token;
  } catch {
    return null;
  }
}
