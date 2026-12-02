// Integration tests against a real Postgres (DATABASE_URL required):
// routing (ENG-HLP-011), ticket number sequence (ENG-HLP-010), status
// workflow (ENG-HLP-014), and comment visibility/auto-reopen (ENG-HLP-015).
import { test } from "node:test";
import assert from "node:assert/strict";

const hasDb = !!process.env.DATABASE_URL;

async function makeUser(
  prisma: InstanceType<typeof import("@prisma/client").PrismaClient>,
  role: "EMPLOYEE" | "TECHNICIAN" | "ADMIN",
  unique: string,
) {
  return prisma.user.create({
    data: {
      entraUserId: `test-${role}-${unique}`,
      email: `${role.toLowerCase()}.${unique}@orionesolutions.in`,
      fullName: `Test ${role}`,
      role,
    },
  });
}

test("ticket auto-routing: mapped category assigns, unmapped lands Unassigned", { skip: !hasDb }, async () => {
  const { prisma } = await import("../lib/prisma.ts");
  const { createTicket } = await import("../lib/services/tickets.ts");
  const { upsertRoutingRule } = await import("../lib/services/routingRules.ts");

  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const employee = await makeUser(prisma, "EMPLOYEE", unique);
  const technician = await makeUser(prisma, "TECHNICIAN", unique);
  const admin = await makeUser(prisma, "ADMIN", unique);

  await upsertRoutingRule("HARDWARE", technician.id, admin.id);

  const { ticket: routedTicket } = await createTicket(
    { title: "Laptop broken", description: "Screen cracked", category: "HARDWARE", urgency: "HIGH" },
    employee.id,
  );
  assert.equal(routedTicket.assignedTechnicianId, technician.id);

  const { ticket: unassignedTicket } = await createTicket(
    { title: "VPN issue", description: "Cannot connect", category: "NETWORK_VPN", urgency: "MEDIUM" },
    employee.id,
  );
  assert.equal(unassignedTicket.assignedTechnicianId, null, "no mapping -> Unassigned, not silently dropped");
  assert.match(routedTicket.ticketNumber, /^OES-\d+$/);
  assert.match(unassignedTicket.ticketNumber, /^OES-\d+$/);
  assert.notEqual(routedTicket.ticketNumber, unassignedTicket.ticketNumber);
});

test("ticket number sequence stays unique under concurrent creation", { skip: !hasDb }, async () => {
  const { prisma } = await import("../lib/prisma.ts");
  const { createTicket } = await import("../lib/services/tickets.ts");

  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const employee = await makeUser(prisma, "EMPLOYEE", unique);

  const results = await Promise.all(
    Array.from({ length: 10 }, (_, i) =>
      createTicket({ title: `Concurrent ${i}`, description: "x", category: "OTHER", urgency: "LOW" }, employee.id),
    ),
  );
  const numbers = results.map((r) => r.ticket.ticketNumber);
  assert.equal(new Set(numbers).size, 10, "every concurrently-created ticket must get a distinct number");
});

test("status workflow: fixed transitions enforced, Closed is immutable", { skip: !hasDb }, async () => {
  const { prisma } = await import("../lib/prisma.ts");
  const { createTicket, updateTicketStatus, InvalidTransitionError } = await import("../lib/services/tickets.ts");

  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const employee = await makeUser(prisma, "EMPLOYEE", unique);
  const admin = await makeUser(prisma, "ADMIN", unique);

  const { ticket } = await createTicket(
    { title: "Workflow test", description: "x", category: "OTHER", urgency: "LOW" },
    employee.id,
  );

  await assert.rejects(() => updateTicketStatus(ticket.id, "WAITING_ON_USER", admin.id), InvalidTransitionError);

  const inProgress = await updateTicketStatus(ticket.id, "IN_PROGRESS", admin.id);
  assert.equal(inProgress.status, "IN_PROGRESS");

  const waiting = await updateTicketStatus(ticket.id, "WAITING_ON_USER", admin.id);
  assert.equal(waiting.status, "WAITING_ON_USER");

  const resolved = await updateTicketStatus(ticket.id, "RESOLVED", admin.id);
  assert.equal(resolved.status, "RESOLVED");
  assert.ok(resolved.resolvedAt);

  const closed = await updateTicketStatus(ticket.id, "CLOSED", admin.id);
  assert.equal(closed.status, "CLOSED");

  await assert.rejects(() => updateTicketStatus(ticket.id, "IN_PROGRESS", admin.id), InvalidTransitionError);
});

test("comments: internal notes hidden from Employee query; only requester's own reply auto-reopens", { skip: !hasDb }, async () => {
  const { prisma } = await import("../lib/prisma.ts");
  const { createTicket, updateTicketStatus } = await import("../lib/services/tickets.ts");
  const { createComment, listComments, ForbiddenCommentError } = await import("../lib/services/comments.ts");

  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const employee = await makeUser(prisma, "EMPLOYEE", unique);
  const technician = await makeUser(prisma, "TECHNICIAN", unique);
  const { upsertRoutingRule } = await import("../lib/services/routingRules.ts");
  await upsertRoutingRule("OTHER", technician.id, technician.id);

  const { ticket } = await createTicket(
    { title: "Comment test", description: "x", category: "OTHER", urgency: "LOW" },
    employee.id,
  );
  await updateTicketStatus(ticket.id, "IN_PROGRESS", technician.id);
  await updateTicketStatus(ticket.id, "WAITING_ON_USER", technician.id);

  const employeeSessionUser = { id: employee.id, role: "EMPLOYEE" as const, email: employee.email };
  const technicianSessionUser = { id: technician.id, role: "TECHNICIAN" as const, email: technician.email };

  await assert.rejects(
    () => createComment(ticket.id, employeeSessionUser, { body: "secret", visibility: "INTERNAL" }),
    ForbiddenCommentError,
  );

  // Technician posting an Internal Note while Waiting on User: status must
  // stay unchanged (only the requester's own reply triggers auto-reopen).
  await createComment(ticket.id, technicianSessionUser, { body: "internal-only note", visibility: "INTERNAL" });
  const afterInternalNote = await prisma.ticket.findUniqueOrThrow({ where: { id: ticket.id } });
  assert.equal(afterInternalNote.status, "WAITING_ON_USER");

  const employeeView = await listComments(ticket.id, employeeSessionUser);
  assert.equal(employeeView.length, 0, "Employee must never see the Internal Note, even via a direct query");

  const technicianView = await listComments(ticket.id, technicianSessionUser);
  assert.equal(technicianView.length, 1);

  // Now the requester's own Public Reply: must auto-reopen to IN_PROGRESS.
  await createComment(ticket.id, employeeSessionUser, { body: "I tried again, still broken", visibility: "PUBLIC" });
  const afterRequesterReply = await prisma.ticket.findUniqueOrThrow({ where: { id: ticket.id } });
  assert.equal(afterRequesterReply.status, "IN_PROGRESS");

  const employeeViewAfter = await listComments(ticket.id, employeeSessionUser);
  assert.equal(employeeViewAfter.length, 1, "Employee sees their own Public Reply, still never the Internal Note");
});
