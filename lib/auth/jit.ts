import { prisma } from "../prisma.ts";
import { writeAuditLog } from "../audit/writeAuditLog.ts";
import type { User } from "@prisma/client";

export interface ProvisionInput {
  entraUserId: string;
  email: string;
  fullName: string;
  department: string | null;
}

/**
 * JIT profile provisioning/sync (REQ-002). Role always comes from the
 * existing DB row if one exists — never from a client-supplied field or ID
 * token claim (an Admin-assigned role must never be reset by a later
 * directory sync). First-time sign-in defaults to EMPLOYEE.
 */
export async function provisionOrSyncUser(input: ProvisionInput): Promise<User> {
  const existing = await prisma.user.findUnique({ where: { entraUserId: input.entraUserId } });

  if (!existing) {
    const created = await prisma.user.create({
      data: {
        entraUserId: input.entraUserId,
        email: input.email,
        fullName: input.fullName,
        department: input.department,
        role: "EMPLOYEE",
        lastLoginAt: new Date(),
      },
    });
    await writeAuditLog({
      actorId: created.id,
      action: "PROFILE_PROVISIONED",
      entityType: "User",
      entityId: created.id,
      afterJson: { email: created.email, department: created.department, role: created.role },
      outcome: "SUCCESS",
    });
    return created;
  }

  const updated = await prisma.user.update({
    where: { id: existing.id },
    data: {
      fullName: input.fullName,
      department: input.department,
      email: input.email,
      lastLoginAt: new Date(),
      // role intentionally not touched here — see function doc comment
    },
  });

  if (existing.fullName !== updated.fullName || existing.department !== updated.department) {
    await writeAuditLog({
      actorId: updated.id,
      action: "PROFILE_SYNCED",
      entityType: "User",
      entityId: updated.id,
      beforeJson: { fullName: existing.fullName, department: existing.department },
      afterJson: { fullName: updated.fullName, department: updated.department },
      outcome: "SUCCESS",
    });
  }

  return updated;
}
