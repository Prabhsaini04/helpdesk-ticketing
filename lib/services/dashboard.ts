import { prisma } from "../prisma.ts";

/** REQ-017: five real-time counters for the admin dashboard. */
export async function getDashboardSummary() {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [totalOpen, highPriority, unassigned, resolvedToday, activeOrUnderRepairAssets] = await Promise.all([
    prisma.ticket.count({ where: { status: { in: ["OPEN", "IN_PROGRESS", "WAITING_ON_USER"] } } }),
    prisma.ticket.count({
      where: { urgency: "HIGH", status: { in: ["OPEN", "IN_PROGRESS", "WAITING_ON_USER"] } },
    }),
    prisma.ticket.count({ where: { assignedTechnicianId: null, status: { in: ["OPEN", "IN_PROGRESS", "WAITING_ON_USER"] } } }),
    prisma.ticket.count({ where: { status: "RESOLVED", resolvedAt: { gte: startOfToday } } }),
    prisma.asset.count({ where: { status: { in: ["ASSIGNED", "UNDER_REPAIR"] } } }),
  ]);

  return { totalOpen, highPriority, unassigned, resolvedToday, activeOrUnderRepairAssets };
}

export async function getTicketsByCategory() {
  const grouped = await prisma.ticket.groupBy({ by: ["category"], _count: { category: true } });
  return grouped.map((g) => ({ category: g.category, count: g._count.category }));
}

export async function getResolvedTrend(days = 7) {
  const since = new Date();
  since.setDate(since.getDate() - (days - 1));
  since.setHours(0, 0, 0, 0);

  const resolved = await prisma.ticket.findMany({
    where: { status: "RESOLVED", resolvedAt: { gte: since } },
    select: { resolvedAt: true },
  });

  const buckets = new Map<string, number>();
  for (let i = 0; i < days; i++) {
    const d = new Date(since);
    d.setDate(d.getDate() + i);
    buckets.set(d.toISOString().slice(0, 10), 0);
  }
  for (const t of resolved) {
    if (!t.resolvedAt) continue;
    const key = t.resolvedAt.toISOString().slice(0, 10);
    if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1);
  }
  return [...buckets.entries()].map(([date, count]) => ({ date, count }));
}
