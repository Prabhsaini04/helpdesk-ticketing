import { prisma } from "../prisma.ts";
import { writeAuditLog } from "../audit/writeAuditLog.ts";
import type { Prisma } from "@prisma/client";

export async function listRoutingRules() {
  return prisma.routingRule.findMany({
    include: { technician: { select: { id: true, fullName: true, email: true } } },
    orderBy: { category: "asc" },
  });
}

/** REQ-008: returns the mapped technician for `category`, or null if no
 * mapping exists yet — the caller (ticket creation) must land the ticket
 * in the Unassigned queue in that case, never drop it silently. */
export async function resolveRoutingTechnician(category: string) {
  const rule = await prisma.routingRule.findUnique({
    where: { category: category as Prisma.RoutingRuleWhereUniqueInput["category"] },
    include: { technician: true },
  });
  return rule?.technician ?? null;
}

export async function upsertRoutingRule(category: string, technicianId: string, actorId: string) {
  const existing = await prisma.routingRule.findUnique({ where: { category: category as Prisma.RoutingRuleWhereUniqueInput["category"] } });

  const rule = await prisma.routingRule.upsert({
    where: { category: category as Prisma.RoutingRuleWhereUniqueInput["category"] },
    create: { category: category as Prisma.RoutingRuleCreateInput["category"], technicianId, updatedById: actorId },
    update: { technicianId, updatedById: actorId },
  });

  await writeAuditLog({
    actorId,
    action: existing ? "ROUTING_RULE_UPDATED" : "ROUTING_RULE_CREATED",
    entityType: "RoutingRule",
    entityId: rule.id,
    beforeJson: existing ?? undefined,
    afterJson: rule,
    outcome: "SUCCESS",
  });

  return rule;
}

export async function deleteRoutingRule(id: string, actorId: string) {
  const existing = await prisma.routingRule.findUniqueOrThrow({ where: { id } });
  // Deleting the rule never touches existing tickets' historical `category`
  // value (REQ-016) — Ticket.category is a plain enum column, not an FK to
  // RoutingRule, so there is nothing to orphan.
  await prisma.routingRule.delete({ where: { id } });

  await writeAuditLog({
    actorId,
    action: "ROUTING_RULE_DELETED",
    entityType: "RoutingRule",
    entityId: id,
    beforeJson: existing,
    outcome: "SUCCESS",
  });
}
