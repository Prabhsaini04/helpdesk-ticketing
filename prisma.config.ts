import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    // Not env(): that throws at config-load time (e.g. for `prisma generate`,
    // which doesn't need a DB connection) if DATABASE_URL is unset.
    url: process.env.DATABASE_URL,
  },
});
