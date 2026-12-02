import { prisma } from "../prisma.ts";

/**
 * The single append-only write path for AuditLog (REQ-020/021). This module
 * intentionally exposes no update/delete function — "immutable" is enforced
 * at the application layer here, and at the database layer by the
 * BEFORE UPDATE OR DELETE trigger added in
 * prisma/migrations/*_audit_log_immutability (defense-in-depth).
 */
export interface AuditLogEntry {
  actorId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  beforeJson?: unknown;
  afterJson?: unknown;
  outcome: string;
}

export async function writeAuditLog(entry: AuditLogEntry): Promise<void> {
  await prisma.auditLog.create({
    data: {
      actorId: entry.actorId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      beforeJson: entry.beforeJson === undefined ? undefined : (entry.beforeJson as object),
      afterJson: entry.afterJson === undefined ? undefined : (entry.afterJson as object),
      outcome: entry.outcome,
    },
  });
}
