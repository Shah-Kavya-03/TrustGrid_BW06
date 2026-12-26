import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { getActiveOrganization } from "@/lib/organization";
import { vendorSchema } from "@/lib/validation/schemas";
import { calculateVendorRisk } from "@/compliance-engine/risk/riskScorer";
import { recomputeOrganizationRiskScores, toVendorDTO } from "@/services/complianceService";
import { getSafeErrorMessage } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const org = await getActiveOrganization();
    if (!org) return NextResponse.json({ vendors: [] });

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim().toLowerCase() ?? "";
    const riskLevel = searchParams.get("riskLevel")?.trim() ?? "";
    const contractStatus = searchParams.get("contractStatus")?.trim() ?? "";

    const where: Record<string, unknown> = { organizationId: org.id };
    if (riskLevel && riskLevel !== "All") where.riskLevel = riskLevel;
    if (contractStatus && contractStatus !== "All") where.contractStatus = contractStatus;

    const rows = await prisma.vendor.findMany({
      where,
      orderBy: [{ riskScore: "desc" }, { vendorName: "asc" }],
    });

    const filtered = search
      ? rows.filter((v) =>
          [v.vendorName, v.category, v.services, v.processingLocation, v.personalDataAccessed]
            .join(" ")
            .toLowerCase()
            .includes(search)
        )
      : rows;

    return NextResponse.json({ vendors: filtered.map(toVendorDTO) });
  } catch (error) {
    console.error("GET /api/vendors error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to load vendors.") },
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
    const parsed = vendorSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const risk = calculateVendorRisk(data);

    const created = await prisma.vendor.create({
      data: {
        organizationId: org.id,
        vendorName: data.vendorName,
        category: data.category,
        services: data.services,
        personalDataAccessed: JSON.stringify(data.personalDataAccessed),
        dataSharingPurpose: data.dataSharingPurpose,
        processingLocation: data.processingLocation,
        contractStatus: data.contractStatus,
        securityAssessmentStatus: data.securityAssessmentStatus,
        encryptionEnabled: data.encryptionEnabled,
        accessControlEnabled: data.accessControlEnabled,
        lastAssessmentDate: data.lastAssessmentDate ? new Date(data.lastAssessmentDate) : null,
        riskScore: risk.score,
        riskLevel: risk.level,
        riskFactorsJson: JSON.stringify(risk.factors),
      },
    });

    await recomputeOrganizationRiskScores(org.id);

    return NextResponse.json({ vendor: toVendorDTO(created) }, { status: 201 });
  } catch (error) {
    console.error("POST /api/vendors error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to create vendor.") },
      { status: 500 }
    );
  }
}
