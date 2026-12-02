/**
 * Tenant/domain validation (REQ-001/002/018). Both checks are required —
 * neither alone is sufficient (threat model Spoofing finding): the `tid`
 * claim is validated against the pinned Entra tenant GUID at the identity
 * level, in addition to (not instead of) the email-domain string check,
 * which a spoofed/guest account in a different tenant could otherwise
 * satisfy on its own.
 */
export interface TenantValidationInput {
  tid: string | undefined | null;
  email: string | undefined | null;
}

export type TenantValidationResult =
  | { ok: true }
  | { ok: false; reason: "missing_tid" | "wrong_tenant" | "missing_email" | "wrong_domain" };

export function validateTenant(
  input: TenantValidationInput,
  expectedTenantId: string,
  expectedEmailDomain: string,
): TenantValidationResult {
  if (!input.tid) return { ok: false, reason: "missing_tid" };
  if (input.tid !== expectedTenantId) return { ok: false, reason: "wrong_tenant" };
  if (!input.email) return { ok: false, reason: "missing_email" };
  const domain = input.email.split("@")[1]?.toLowerCase();
  if (domain !== expectedEmailDomain.toLowerCase()) return { ok: false, reason: "wrong_domain" };
  return { ok: true };
}
