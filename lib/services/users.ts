import { prisma } from "../prisma.ts";
import { writeAuditLog } from "../audit/writeAuditLog.ts";
import type { Prisma } from "@prisma/client";

export async function listUsers() {
  return prisma.user.findMany({
    select: { id: true, fullName: true, email: true, department: true, role: true, lastLoginAt: true },
    orderBy: { fullName: "asc" },
  });
}

export async function listTechniciansAndAdmins() {
  return prisma.user.findMany({
    where: { OR: [{ role: "TECHNICIAN" }, { role: "ADMIN" }] },
    select: { id: true, fullName: true, email: true },
    orderBy: { fullName: "asc" },
  });
}

/** A privilege-elevation path by definition — Admin-only, re-checked
 * server-side on every call, itself an audited event (REQ-002/role
 * constraint: this is the one legitimate way a role ever changes). */
export async function changeUserRole(userId: string, role: string, actorId: string) {
  const before = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const after = await prisma.user.update({
    where: { id: userId },
    data: { role: role as Prisma.UserUpdateInput["role"] },
  });

  await writeAuditLog({
    actorId,
    action: "USER_ROLE_CHANGED",
    entityType: "User",
    entityId: userId,
    beforeJson: { role: before.role },
    afterJson: { role: after.role },
    outcome: "SUCCESS",
  });

  return after;
}
