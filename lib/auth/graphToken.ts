import { getToken } from "next-auth/jwt";
import type { NextRequest } from "next/server";

/**
 * Reads the raw delegated Microsoft Graph access token out of the
 * encrypted session JWT, server-side only, for use strictly within the
 * current request (ADR-HLP-002: the synchronous ticket-creation Teams
 * message, never a background-refreshed/persisted token). This never goes
 * through the public /api/auth/session endpoint, so the raw Graph token is
 * never exposed to any client-side script.
 */
export async function getDelegatedGraphAccessToken(request: NextRequest): Promise<string | null> {
  const token = await getToken({ req: request, secret: process.env.AUTH_SECRET });
  const accessToken = (token as { accessToken?: string } | null)?.accessToken;
  return accessToken ?? null;
}
