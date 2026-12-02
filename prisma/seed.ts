/**
 * ENG-HLP-022: seed script MECHANISM only. Real department/category-
 * technician mapping values are UNKNOWN (REQUIREMENTS.md §8, open
 * question #1) — every value below is a clearly-marked placeholder
 * (`TBD-...`), never real org configuration. Do not run this against a
 * prod-pointed DATABASE_URL; the check below refuses to run if NODE_ENV
 * is "production" without an explicit override, since this is dev/test
 * tooling only.
 */
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

async function main() {
  if (process.env.NODE_ENV === "production" && !process.env.ALLOW_SEED_IN_PRODUCTION) {
    throw new Error("Refusing to run placeholder seed data against a production-configured environment.");
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

  // Placeholder admin/technician accounts — a real deployment's first Admin
  // is JIT-provisioned from an actual Entra sign-in, then promoted via
  // /admin/users; these rows only exist so routing rules have someone to
  // point at in a fresh local dev database.
  const admin = await prisma.user.upsert({
    where: { entraUserId: "TBD-seed-admin" },
    update: {},
    create: {
      entraUserId: "TBD-seed-admin",
      email: "admin.seed@orionesolutions.in",
      fullName: "TBD Seed Admin",
      department: "TBD-department",
      role: "ADMIN",
    },
  });

  const technician = await prisma.user.upsert({
    where: { entraUserId: "TBD-seed-technician" },
    update: {},
    create: {
      entraUserId: "TBD-seed-technician",
      email: "technician.seed@orionesolutions.in",
      fullName: "TBD Seed Technician",
      department: "TBD-IT-department",
      role: "TECHNICIAN",
    },
  });

  // Placeholder category -> technician routing rules (REQ-008/016). Every
  // category points at the single seed technician above — not a real
  // staffing decision, just enough for local testing so tickets don't all
  // land Unassigned during development.
  const categories = ["HARDWARE", "SOFTWARE_ACCESS", "NETWORK_VPN", "EMAIL_M365", "OTHER"] as const;
  for (const category of categories) {
    await prisma.routingRule.upsert({
      where: { category },
      update: {},
      create: { category, technicianId: technician.id, updatedById: admin.id },
    });
  }

  console.log("Seed complete (placeholder data only — see file header).");
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
