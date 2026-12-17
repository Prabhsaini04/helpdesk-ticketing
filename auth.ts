import NextAuth from "next-auth";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import Credentials from "next-auth/providers/credentials";
import type { Role } from "@prisma/client";
import { validateTenant } from "@/lib/auth/tenant";
import { provisionOrSyncUser } from "@/lib/auth/jit";
import { writeAuditLog } from "@/lib/audit/writeAuditLog";
import { prisma } from "@/lib/prisma";

/**
 * TEMPORARY LOCAL PREVIEW ONLY — not a real feature, never committed.
 * Lets you preview the authenticated UI without a real Entra ID app
 * registration, by signing in directly as one of the two placeholder seed
 * accounts (prisma/seed.ts) — nothing else. Strictly opt-in via
 * ENABLE_DEV_PREVIEW_LOGIN=true, which must never be set anywhere real.
 */
const DEV_PREVIEW_LOGIN_ENABLED = process.env.ENABLE_DEV_PREVIEW_LOGIN === "true";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: Role;
      email: string;
      name?: string | null;
    };
  }
}

// Module augmentation for "next-auth/jwt" is deliberately skipped here: this
// next-auth v5 beta's own .d.ts files have internal type errors (unrelated
// to this project) that make `declare module "next-auth/jwt"` fail to
// resolve under this tsconfig. The extra fields are accessed via the local
// ExtendedJWT cast below instead.
interface ExtendedJWT {
  userId?: string;
  role?: Role;
  // Raw delegated Graph access token, kept ONLY inside the encrypted JWT —
  // never added to the `session` callback's return value, so it is never
  // reachable via the public /api/auth/session endpoint. Read server-side
  // only, via lib/auth/graphToken.ts, and only for the synchronous
  // ticket-creation Teams message (ADR-HLP-002) — never refreshed.
  accessToken?: string;
}

const ORION_TENANT_ID = process.env.ORION_TENANT_ID ?? "";
const ORION_EMAIL_DOMAIN = process.env.ORION_EMAIL_DOMAIN ?? "orionesolutions.in";

async function fetchDepartment(accessToken: string): Promise<string | null> {
  try {
    const res = await fetch("https://graph.microsoft.com/v1.0/me?$select=department", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { department?: string | null };
    return json.department ?? null;
  } catch {
    return null;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    MicrosoftEntraID({
      issuer: process.env.AUTH_MICROSOFT_ENTRA_ID_ISSUER,
      authorization: { params: { scope: "openid profile email User.Read" } },
      // Minimal profile mapping (data minimization, REQ-021): only what's
      // actually used downstream. `tid` is preserved for signIn's tenant
      // check; no profile photo is fetched (not a stated purpose here).
      profile(profile) {
        return {
          id: profile.oid as string,
          email: profile.email as string,
          name: profile.name as string,
          tid: profile.tid as string,
        };
      },
    }),
    ...(DEV_PREVIEW_LOGIN_ENABLED
      ? [
          Credentials({
            id: "dev-preview",
            name: "Local preview (seed accounts only)",
            credentials: { email: { label: "Seed account email", type: "text" } },
            async authorize(credentials) {
              const email = credentials?.email as string | undefined;
              if (!email) return null;
              const user = await prisma.user.findUnique({ where: { email } });
              // Only ever the two placeholder seed accounts — never a real
              // JIT-provisioned employee record, even with this enabled.
              if (!user || !user.entraUserId.startsWith("TBD-seed-")) return null;
              return { id: user.id, email: user.email, name: user.fullName };
            },
          }),
        ]
      : []),
  ],
  session: { strategy: "jwt" },
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider === "dev-preview") return true; // already restricted in authorize()
      const tid = (profile as { tid?: string } | undefined)?.tid;
      const email = profile?.email;
      const result = validateTenant({ tid, email }, ORION_TENANT_ID, ORION_EMAIL_DOMAIN);

      if (!result.ok) {
        await writeAuditLog({
          actorId: null,
          action: "SIGN_IN_DENIED",
          entityType: "User",
          entityId: null,
          afterJson: { attemptedEmail: email ?? null, attemptedTenant: tid ?? null, reason: result.reason },
          outcome: "FAILURE",
        });
        return false;
      }
      return true;
    },

    async jwt({ token, account, profile, user }) {
      if (account?.provider === "dev-preview" && user) {
        const dbUser = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
        (token as ExtendedJWT).userId = dbUser.id;
        (token as ExtendedJWT).role = dbUser.role;
        return token;
      }
      // Only runs the (DB-touching) provisioning step on the actual sign-in
      // request, not on every subsequent token refresh.
      if (account && profile) {
        const entraUserId = (profile as { oid?: string }).oid ?? profile.sub ?? "";
        const email = (profile.email as string) ?? "";
        const fullName = (profile.name as string) ?? email;
        const department = account.access_token
          ? await fetchDepartment(account.access_token)
          : null;

        const user = await provisionOrSyncUser({
          entraUserId,
          email,
          fullName,
          department,
        });

        await writeAuditLog({
          actorId: user.id,
          action: "SIGN_IN_SUCCESS",
          entityType: "User",
          entityId: user.id,
          outcome: "SUCCESS",
        });

        (token as ExtendedJWT).userId = user.id;
        (token as ExtendedJWT).role = user.role;
        (token as ExtendedJWT).accessToken = account.access_token;
      }
      return token;
    },

    async session({ session, token }) {
      const { userId, role } = token as ExtendedJWT;
      if (userId && role) {
        session.user.id = userId;
        session.user.role = role;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
});
