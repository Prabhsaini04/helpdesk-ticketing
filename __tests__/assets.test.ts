// Integration tests against a real Postgres (DATABASE_URL required) — asset
// CRUD, custody lifecycle (ENG-HLP-007/008), and CSV import (ENG-HLP-009).
import { test } from "node:test";
import assert from "node:assert/strict";

const hasDb = !!process.env.DATABASE_URL;

test("asset CRUD + custody lifecycle", { skip: !hasDb }, async (t) => {
  const { prisma } = await import("../lib/prisma.ts");
  const { createAsset, assignAsset, checkinAsset, DuplicateAssetTagError, AssetNotAvailableError } = await import(
    "../lib/services/assets.ts"
  );

  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const assetTag = `TEST-${unique}`;
  const admin = await prisma.user.create({
    data: {
      entraUserId: `test-admin-${unique}`,
      email: `admin.${unique}@orionesolutions.in`,
      fullName: "Test Admin",
      role: "ADMIN",
    },
  });
  const employee = await prisma.user.create({
    data: {
      entraUserId: `test-emp-${unique}`,
      email: `emp.${unique}@orionesolutions.in`,
      fullName: "Test Employee",
      role: "EMPLOYEE",
    },
  });

  await t.test("rejects a duplicate asset tag", async () => {
    await createAsset(
      { assetTag, category: "LAPTOP", brand: "Dell", model: "Latitude", serialNumber: `SN-${unique}` },
      admin.id,
    );
    await assert.rejects(
      () =>
        createAsset(
          { assetTag, category: "LAPTOP", brand: "Dell", model: "Latitude", serialNumber: `SN2-${unique}` },
          admin.id,
        ),
      DuplicateAssetTagError,
    );
  });

  const asset = await prisma.asset.findUniqueOrThrow({ where: { assetTag } });

  await t.test("assign then checkin updates status and custody log", async () => {
    const assigned = await assignAsset(asset.id, employee.email, admin.id);
    assert.equal(assigned.status, "ASSIGNED");
    assert.equal(assigned.currentCustodianId, employee.id);

    await assert.rejects(() => assignAsset(asset.id, employee.email, admin.id), AssetNotAvailableError);

    const checkedIn = await checkinAsset(asset.id, admin.id, "IN_STOCK");
    assert.equal(checkedIn.status, "IN_STOCK");
    assert.equal(checkedIn.currentCustodianId, null);

    const custodyRows = await prisma.assetCustodyLog.findMany({ where: { assetId: asset.id } });
    assert.equal(custodyRows.length, 1);
    assert.ok(custodyRows[0].checkedInAt, "custody row must be closed with a checked-in timestamp");
  });

  await t.test("audit log recorded create/assign/checkin", async () => {
    const entries = await prisma.auditLog.findMany({ where: { entityId: asset.id }, orderBy: { timestamp: "asc" } });
    const actions = entries.map((e) => e.action);
    assert.deepEqual(actions, ["ASSET_CREATED", "ASSET_ASSIGNED", "ASSET_CHECKED_IN"]);
  });
});

test("CSV import: partial success, duplicate/required-field rejection, assigned_to_email resolution", { skip: !hasDb }, async () => {
  const { prisma } = await import("../lib/prisma.ts");
  const { importAssetsCsv } = await import("../lib/services/assetCsv.ts");

  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const admin = await prisma.user.create({
    data: {
      entraUserId: `test-admin-csv-${unique}`,
      email: `admin.csv.${unique}@orionesolutions.in`,
      fullName: "CSV Admin",
      role: "ADMIN",
    },
  });
  const employee = await prisma.user.create({
    data: {
      entraUserId: `test-emp-csv-${unique}`,
      email: `emp.csv.${unique}@orionesolutions.in`,
      fullName: "CSV Employee",
      role: "EMPLOYEE",
    },
  });

  const existingTag = `CSV-EXIST-${unique}`;
  await prisma.asset.create({
    data: { assetTag: existingTag, category: "LAPTOP", brand: "HP", model: "EliteBook", serialNumber: `SN-EXIST-${unique}` },
  });

  const csv = [
    "asset_tag,category,brand,model,serial_number,specs,status,assigned_to_email,purchase_date,warranty_expiry",
    `CSV-NEW-${unique},LAPTOP,Lenovo,ThinkPad,SN-NEW-${unique},16GB RAM,,${employee.email},,`,
    `${existingTag},LAPTOP,HP,EliteBook,SN-DUP-${unique},,,,,`, // duplicate tag
    `,LAPTOP,HP,EliteBook,SN-MISSING-${unique},,,,,`, // missing required asset_tag
  ].join("\n");

  const summary = await importAssetsCsv(csv, admin.id);

  assert.equal(summary.createdCount, 1);
  assert.equal(summary.rejectedCount, 2);
  assert.equal(summary.results[0].status, "created");
  assert.equal(summary.results[1].error, "Duplicate Asset Tag");
  assert.equal(summary.results[2].error, "Missing required field");

  const created = await prisma.asset.findUniqueOrThrow({ where: { assetTag: `CSV-NEW-${unique}` } });
  assert.equal(created.status, "ASSIGNED");
  assert.equal(created.currentCustodianId, employee.id);
});
