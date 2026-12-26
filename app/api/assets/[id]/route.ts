import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { getActiveOrganization } from "@/lib/organization";
import { dataAssetUpdateSchema } from "@/lib/validation/schemas";
import { calculateAssetRisk } from "@/compliance-engine/risk/riskScorer";
import { detectConfigChangeDrift } from "@/compliance-engine/drift/driftDetector";
import { toAssetDTO } from "@/services/complianceService";
import { getSafeErrorMessage } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const org = await getActiveOrganization();
    if (!org) return NextResponse.json({ error: "Organization not found." }, { status: 404 });

    const asset = await prisma.dataAsset.findFirst({
      where: { id: params.id, organizationId: org.id },
    });
    if (!asset) {
      return NextResponse.json({ error: "Data asset not found." }, { status: 404 });
    }

    return NextResponse.json({ asset: toAssetDTO(asset) });
  } catch (error) {
    console.error("GET /api/assets/[id] error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to load data asset.") },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const org = await getActiveOrganization();
    if (!org) return NextResponse.json({ error: "Organization not found." }, { status: 404 });

    const existing = await prisma.dataAsset.findFirst({
      where: { id: params.id, organizationId: org.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Data asset not found." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = dataAssetUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const merged = {
      dataCategory: data.dataCategory ?? existing.dataCategory,
      dataFields: data.dataFields ?? existing.dataFields,
      estimatedRecords: data.estimatedRecords ?? existing.estimatedRecords,
      thirdPartySharing: data.thirdPartySharing ?? existing.thirdPartySharing,
      linkedVendorIds: data.linkedVendorIds ?? existing.linkedVendorIds,
      encryptionEnabled: data.encryptionEnabled ?? existing.encryptionEnabled,
      accessControlEnabled: data.accessControlEnabled ?? existing.accessControlEnabled,
      loggingEnabled: data.loggingEnabled ?? existing.loggingEnabled,
      consentStatus: data.consentStatus ?? existing.consentStatus,
      retentionMonths: data.retentionMonths ?? existing.retentionMonths,
      logRetentionDays: data.logRetentionDays ?? existing.logRetentionDays,
      storageLocation: data.storageLocation ?? existing.storageLocation,
    };

    const vendors = await prisma.vendor.findMany({
      where: { organizationId: org.id },
      select: { id: true, riskScore: true },
    });
    const vendorRiskMap = new Map(vendors.map((v) => [v.id, v.riskScore]));
    const risk = calculateAssetRisk(merged, vendorRiskMap);

    const updated = await prisma.dataAsset.update({
      where: { id: existing.id },
      data: {
        ...(data.assetName !== undefined ? { assetName: data.assetName } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.department !== undefined ? { department: data.department } : {}),
        ...(data.dataCategory !== undefined ? { dataCategory: data.dataCategory } : {}),
        ...(data.dataFields !== undefined ? { dataFields: JSON.stringify(data.dataFields) } : {}),
        ...(data.processingPurpose !== undefined ? { processingPurpose: data.processingPurpose } : {}),
        ...(data.collectionMethod !== undefined ? { collectionMethod: data.collectionMethod } : {}),
        ...(data.storageLocation !== undefined ? { storageLocation: data.storageLocation } : {}),
        ...(data.retentionPeriod !== undefined ? { retentionPeriod: data.retentionPeriod } : {}),
        ...(data.retentionMonths !== undefined ? { retentionMonths: data.retentionMonths } : {}),
        ...(data.logRetentionDays !== undefined ? { logRetentionDays: data.logRetentionDays } : {}),
        ...(data.estimatedRecords !== undefined ? { estimatedRecords: data.estimatedRecords } : {}),
        ...(data.dataOwner !== undefined ? { dataOwner: data.dataOwner } : {}),
        ...(data.thirdPartySharing !== undefined ? { thirdPartySharing: data.thirdPartySharing } : {}),
        ...(data.linkedVendorIds !== undefined ? { linkedVendorIds: JSON.stringify(data.linkedVendorIds) } : {}),
        ...(data.encryptionEnabled !== undefined ? { encryptionEnabled: data.encryptionEnabled } : {}),
        ...(data.accessControlEnabled !== undefined ? { accessControlEnabled: data.accessControlEnabled } : {}),
        ...(data.loggingEnabled !== undefined ? { loggingEnabled: data.loggingEnabled } : {}),
        ...(data.consentStatus !== undefined ? { consentStatus: data.consentStatus } : {}),
        ...(data.evidenceAvailable !== undefined ? { evidenceAvailable: data.evidenceAvailable } : {}),
        ...(data.expectedEncryption !== undefined ? { expectedEncryption: data.expectedEncryption } : {}),
        ...(data.expectedAccessControl !== undefined ? { expectedAccessControl: data.expectedAccessControl } : {}),
        ...(data.expectedLogging !== undefined ? { expectedLogging: data.expectedLogging } : {}),
        ...(data.expectedLogRetention !== undefined ? { expectedLogRetention: data.expectedLogRetention } : {}),
        riskScore: risk.score,
        riskLevel: risk.level,
        riskFactorsJson: JSON.stringify(risk.factors),
      },
    });

    // Automatically log configuration drift events when safeguards change
    const drifts = detectConfigChangeDrift(existing.id, updated.assetName, existing, updated);
    for (const d of drifts) {
      await prisma.driftEvent.create({
        data: {
          assetId: existing.id,
          parameterName: d.parameterName,
          previousValue: d.previousValue,
          currentValue: d.currentValue,
          severity: d.severity,
          recommendation: d.recommendation,
          source: "Manual Change Detection",
          status: "Open",
        },
      });
    }

    return NextResponse.json({
      asset: toAssetDTO(updated),
      driftEventsCreated: drifts.length,
    });
  } catch (error) {
    console.error("PATCH /api/assets/[id] error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to update data asset.") },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const org = await getActiveOrganization();
    if (!org) return NextResponse.json({ error: "Organization not found." }, { status: 404 });

    const existing = await prisma.dataAsset.findFirst({
      where: { id: params.id, organizationId: org.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Data asset not found." }, { status: 404 });
    }

    await prisma.dataAsset.delete({ where: { id: existing.id } });
    return NextResponse.json({ deleted: true, id: existing.id });
  } catch (error) {
    console.error("DELETE /api/assets/[id] error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to delete data asset.") },
      { status: 500 }
    );
  }
}
