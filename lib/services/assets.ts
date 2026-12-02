import { prisma } from "../prisma.ts";
import { writeAuditLog } from "../audit/writeAuditLog.ts";
import type { Prisma } from "@prisma/client";

export interface AssetFilters {
  status?: string;
  category?: string;
  q?: string;
}

export async function listAssets(filters: AssetFilters) {
  const where: Prisma.AssetWhereInput = {};
  if (filters.status) where.status = filters.status as Prisma.EnumAssetStatusFilter["equals"];
  if (filters.category) where.category = filters.category as Prisma.EnumAssetCategoryFilter["equals"];
  if (filters.q) {
    where.OR = [
      { assetTag: { contains: filters.q, mode: "insensitive" } },
      { serialNumber: { contains: filters.q, mode: "insensitive" } },
      { brand: { contains: filters.q, mode: "insensitive" } },
      { model: { contains: filters.q, mode: "insensitive" } },
    ];
  }
  return prisma.asset.findMany({
    where,
    include: { currentCustodian: { select: { id: true, fullName: true, email: true } } },
    orderBy: { createdAt: "desc" },
  });
}

export async function listMyAssets(userId: string) {
  return prisma.asset.findMany({
    where: { currentCustodianId: userId },
    orderBy: { createdAt: "desc" },
  });
}

export async function getAssetById(id: string) {
  return prisma.asset.findUnique({
    where: { id },
    include: {
      currentCustodian: { select: { id: true, fullName: true, email: true } },
      custodyLog: {
        orderBy: { checkedOutAt: "desc" },
        include: { user: { select: { id: true, fullName: true, email: true } } },
      },
    },
  });
}

export interface CreateAssetInput {
  assetTag: string;
  category: string;
  brand: string;
  model: string;
  serialNumber: string;
  specs?: string | null;
  status?: string;
  purchaseDate?: Date | null;
  warrantyExpiry?: Date | null;
}

export class DuplicateAssetTagError extends Error {}

export async function createAsset(input: CreateAssetInput, actorId: string) {
  const existing = await prisma.asset.findUnique({ where: { assetTag: input.assetTag } });
  if (existing) throw new DuplicateAssetTagError(`Asset Tag ${input.assetTag} already exists`);

  const asset = await prisma.asset.create({
    data: {
      assetTag: input.assetTag,
      category: input.category as Prisma.AssetCreateInput["category"],
      brand: input.brand,
      model: input.model,
      serialNumber: input.serialNumber,
      specs: input.specs ?? null,
      status: (input.status as Prisma.AssetCreateInput["status"]) ?? "IN_STOCK",
      purchaseDate: input.purchaseDate ?? null,
      warrantyExpiry: input.warrantyExpiry ?? null,
    },
  });

  await writeAuditLog({
    actorId,
    action: "ASSET_CREATED",
    entityType: "Asset",
    entityId: asset.id,
    afterJson: asset,
    outcome: "SUCCESS",
  });

  return asset;
}

export async function updateAsset(id: string, input: Partial<CreateAssetInput>, actorId: string) {
  const before = await prisma.asset.findUniqueOrThrow({ where: { id } });

  const after = await prisma.asset.update({
    where: { id },
    data: {
      ...(input.assetTag !== undefined && { assetTag: input.assetTag }),
      ...(input.category !== undefined && { category: input.category as Prisma.AssetUpdateInput["category"] }),
      ...(input.brand !== undefined && { brand: input.brand }),
      ...(input.model !== undefined && { model: input.model }),
      ...(input.serialNumber !== undefined && { serialNumber: input.serialNumber }),
      ...(input.specs !== undefined && { specs: input.specs }),
      ...(input.status !== undefined && { status: input.status as Prisma.AssetUpdateInput["status"] }),
      ...(input.purchaseDate !== undefined && { purchaseDate: input.purchaseDate }),
      ...(input.warrantyExpiry !== undefined && { warrantyExpiry: input.warrantyExpiry }),
    },
  });

  await writeAuditLog({
    actorId,
    action: "ASSET_UPDATED",
    entityType: "Asset",
    entityId: id,
    beforeJson: before,
    afterJson: after,
    outcome: "SUCCESS",
  });

  return after;
}

export class AssetNotAvailableError extends Error {}
export class UserNotFoundError extends Error {}

export async function assignAsset(assetId: string, userEmail: string, actorId: string) {
  return prisma.$transaction(async (tx) => {
    const asset = await tx.asset.findUniqueOrThrow({ where: { id: assetId } });
    if (asset.status === "ASSIGNED" || asset.currentCustodianId) {
      throw new AssetNotAvailableError("Asset is already assigned");
    }

    const custodian = await tx.user.findUnique({ where: { email: userEmail } });
    if (!custodian) {
      throw new UserNotFoundError(`No user found with email ${userEmail}`);
    }
    const userId = custodian.id;

    const updated = await tx.asset.update({
      where: { id: assetId },
      data: { status: "ASSIGNED", currentCustodianId: userId },
    });

    const custody = await tx.assetCustodyLog.create({
      data: { assetId, userId, actorId },
    });

    await tx.auditLog.create({
      data: {
        actorId,
        action: "ASSET_ASSIGNED",
        entityType: "Asset",
        entityId: assetId,
        beforeJson: { status: asset.status, currentCustodianId: asset.currentCustodianId },
        afterJson: { status: updated.status, currentCustodianId: updated.currentCustodianId, custodyLogId: custody.id },
        outcome: "SUCCESS",
      },
    });

    return updated;
  });
}

export async function checkinAsset(assetId: string, actorId: string, nextStatus: "IN_STOCK" | "UNDER_REPAIR" | "RETIRED" = "IN_STOCK") {
  return prisma.$transaction(async (tx) => {
    const asset = await tx.asset.findUniqueOrThrow({ where: { id: assetId } });

    const openCustody = await tx.assetCustodyLog.findFirst({
      where: { assetId, checkedInAt: null },
      orderBy: { checkedOutAt: "desc" },
    });
    if (openCustody) {
      await tx.assetCustodyLog.update({
        where: { id: openCustody.id },
        data: { checkedInAt: new Date() },
      });
    }

    const updated = await tx.asset.update({
      where: { id: assetId },
      data: { status: nextStatus, currentCustodianId: null },
    });

    await tx.auditLog.create({
      data: {
        actorId,
        action: "ASSET_CHECKED_IN",
        entityType: "Asset",
        entityId: assetId,
        beforeJson: { status: asset.status, currentCustodianId: asset.currentCustodianId },
        afterJson: { status: updated.status },
        outcome: "SUCCESS",
      },
    });

    return updated;
  });
}
