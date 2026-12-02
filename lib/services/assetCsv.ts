import { prisma } from "../prisma.ts";
import { parseCsv, toCsv } from "./csv.ts";
import { listAssets, type AssetFilters } from "./assets.ts";
import type { Prisma } from "@prisma/client";

// REQ-005 confirmed column schema.
const REQUIRED_COLUMNS = ["asset_tag", "category", "brand", "model", "serial_number"] as const;
const ALL_COLUMNS = [
  "asset_tag",
  "category",
  "brand",
  "model",
  "serial_number",
  "specs",
  "status",
  "assigned_to_email",
  "purchase_date",
  "warranty_expiry",
] as const;

// Implementation default (not a stated requirement) — see implementation
// plan §6 risk 2: no row cap was specified upstream; this MVP has no job
// queue, so import stays synchronous and capped to avoid a large-file DoS.
export const MAX_IMPORT_ROWS = 2000;

export interface ImportRowResult {
  row: number;
  assetTag?: string;
  status: "created" | "rejected";
  error?: string;
}

export interface ImportSummary {
  results: ImportRowResult[];
  createdCount: number;
  rejectedCount: number;
}

export async function importAssetsCsv(text: string, actorId: string): Promise<ImportSummary> {
  const rows = parseCsv(text);
  if (rows.length === 0) {
    return { results: [], createdCount: 0, rejectedCount: 0 };
  }

  const header = rows[0].map((h) => h.trim().toLowerCase());
  const missingColumns = REQUIRED_COLUMNS.filter((c) => !header.includes(c));
  if (missingColumns.length > 0) {
    return {
      results: [
        {
          row: 0,
          status: "rejected",
          error: `Missing required column(s): ${missingColumns.join(", ")}`,
        },
      ],
      createdCount: 0,
      rejectedCount: 1,
    };
  }

  const dataRows = rows.slice(1, 1 + MAX_IMPORT_ROWS);
  const results: ImportRowResult[] = [];

  for (let i = 0; i < dataRows.length; i++) {
    const rowNumber = i + 2; // 1-indexed + header row
    const record: Record<string, string> = {};
    header.forEach((col, idx) => {
      record[col] = (dataRows[i][idx] ?? "").trim();
    });

    const assetTag = record["asset_tag"];
    const category = record["category"]?.toUpperCase();
    const brand = record["brand"];
    const model = record["model"];
    const serialNumber = record["serial_number"];

    if (!assetTag || !category || !brand || !model || !serialNumber) {
      results.push({ row: rowNumber, assetTag, status: "rejected", error: "Missing required field" });
      continue;
    }

    try {
      const existing = await prisma.asset.findUnique({ where: { assetTag } });
      if (existing) {
        results.push({ row: rowNumber, assetTag, status: "rejected", error: "Duplicate Asset Tag" });
        continue;
      }

      let custodianId: string | null = null;
      const assignedEmail = record["assigned_to_email"];
      if (assignedEmail) {
        const custodian = await prisma.user.findUnique({ where: { email: assignedEmail } });
        if (!custodian) {
          results.push({
            row: rowNumber,
            assetTag,
            status: "rejected",
            error: `assigned_to_email ${assignedEmail} does not match any known user`,
          });
          continue;
        }
        custodianId = custodian.id;
      }

      const status = (record["status"]?.toUpperCase() || (custodianId ? "ASSIGNED" : "IN_STOCK")) as Prisma.AssetCreateInput["status"];

      await prisma.$transaction(async (tx) => {
        const asset = await tx.asset.create({
          data: {
            assetTag,
            category: category as Prisma.AssetCreateInput["category"],
            brand,
            model,
            serialNumber,
            specs: record["specs"] || null,
            status,
            currentCustodianId: custodianId,
            purchaseDate: record["purchase_date"] ? new Date(record["purchase_date"]) : null,
            warrantyExpiry: record["warranty_expiry"] ? new Date(record["warranty_expiry"]) : null,
          },
        });
        if (custodianId) {
          await tx.assetCustodyLog.create({
            data: { assetId: asset.id, userId: custodianId, actorId },
          });
        }
        await tx.auditLog.create({
          data: {
            actorId,
            action: "ASSET_IMPORTED",
            entityType: "Asset",
            entityId: asset.id,
            afterJson: asset,
            outcome: "SUCCESS",
          },
        });
      });

      results.push({ row: rowNumber, assetTag, status: "created" });
    } catch (err) {
      results.push({
        row: rowNumber,
        assetTag,
        status: "rejected",
        error: err instanceof Error ? err.message : "Unknown error",
      });
    }
  }

  return {
    results,
    createdCount: results.filter((r) => r.status === "created").length,
    rejectedCount: results.filter((r) => r.status === "rejected").length,
  };
}

export async function exportAssetsCsv(filters: AssetFilters): Promise<string> {
  const assets = await listAssets(filters);
  const header = [...ALL_COLUMNS];
  const rows = assets.map((a) => [
    a.assetTag,
    a.category,
    a.brand,
    a.model,
    a.serialNumber,
    a.specs ?? "",
    a.status,
    a.currentCustodian?.email ?? "",
    a.purchaseDate ? a.purchaseDate.toISOString().slice(0, 10) : "",
    a.warrantyExpiry ? a.warrantyExpiry.toISOString().slice(0, 10) : "",
  ]);
  return toCsv([header, ...rows]);
}
