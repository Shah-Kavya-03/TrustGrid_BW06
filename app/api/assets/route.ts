import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { getActiveOrganization } from "@/lib/organization";
import { dataAssetSchema } from "@/lib/validation/schemas";
import { calculateAssetRisk } from "@/compliance-engine/risk/riskScorer";
import { toAssetDTO } from "@/services/complianceService";
import { getSafeErrorMessage } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const org = await getActiveOrganization();
    if (!org) return NextResponse.json({ assets: [] });

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim().toLowerCase() ?? "";
    const category = searchParams.get("category")?.trim() ?? "";
    const riskLevel = searchParams.get("riskLevel")?.trim() ?? "";
    const encryption = searchParams.get("encryption")?.trim() ?? "";

    const where: Record<string, unknown> = { organizationId: org.id };
    if (category && category !== "All") where.dataCategory = category;
    if (riskLevel && riskLevel !== "All") where.riskLevel = riskLevel;
    if (encryption === "enabled") where.encryptionEnabled = true;
    if (encryption === "disabled") where.encryptionEnabled = false;

    const rows = await prisma.dataAsset.findMany({
      where,
      orderBy: [{ riskScore: "desc" }, { assetName: "asc" }],
    });

    const filtered = search
      ? rows.filter((a) =>
          [a.assetName, a.department, a.dataCategory, a.dataOwner, a.dataFields, a.storageLocation]
            .join(" ")
            .toLowerCase()
            .includes(search)
        )
      : rows;

    return NextResponse.json({ assets: filtered.map(toAssetDTO) });
  } catch (error) {
    console.error("GET /api/assets error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to load personal-data inventory.") },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const org = await getActiveOrganization();
    if (!org) {
      return NextResponse.json(
        { error: "Organization record not found. Run database seed first." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const parsed = dataAssetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const vendors = await prisma.vendor.findMany({
      where: { organizationId: org.id },
      select: { id: true, riskScore: true },
    });
    const vendorRiskMap = new Map(vendors.map((v) => [v.id, v.riskScore]));
    const risk = calculateAssetRisk(data, vendorRiskMap);

    const created = await prisma.dataAsset.create({
      data: {
        organizationId: org.id,
        assetName: data.assetName,
        description: data.description,
        department: data.department,
        dataCategory: data.dataCategory,
        dataFields: JSON.stringify(data.dataFields),
        processingPurpose: data.processingPurpose,
        collectionMethod: data.collectionMethod,
        storageLocation: data.storageLocation,
        retentionPeriod: data.retentionPeriod,
        retentionMonths: data.retentionMonths,
        logRetentionDays: data.logRetentionDays,
        estimatedRecords: data.estimatedRecords,
        dataOwner: data.dataOwner,
        thirdPartySharing: data.thirdPartySharing,
        linkedVendorIds: JSON.stringify(data.linkedVendorIds),
        encryptionEnabled: data.encryptionEnabled,
        accessControlEnabled: data.accessControlEnabled,
        loggingEnabled: data.loggingEnabled,
        consentStatus: data.consentStatus,
        evidenceAvailable: data.evidenceAvailable,
        expectedEncryption: data.expectedEncryption ?? true,
        expectedAccessControl: data.expectedAccessControl ?? true,
        expectedLogging: data.expectedLogging ?? true,
        expectedLogRetention: data.expectedLogRetention ?? 180,
        riskScore: risk.score,
        riskLevel: risk.level,
        riskFactorsJson: JSON.stringify(risk.factors),
      },
    });

    return NextResponse.json({ asset: toAssetDTO(created) }, { status: 201 });
  } catch (error) {
    console.error("POST /api/assets error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to create data asset.") },
      { status: 500 }
    );
  }
}
