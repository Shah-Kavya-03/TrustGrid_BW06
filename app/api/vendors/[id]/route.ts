import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { getActiveOrganization } from "@/lib/organization";
import { vendorUpdateSchema } from "@/lib/validation/schemas";
import { calculateVendorRisk } from "@/compliance-engine/risk/riskScorer";
import { recomputeOrganizationRiskScores, toVendorDTO } from "@/services/complianceService";
import { getSafeErrorMessage } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const org = await getActiveOrganization();
    if (!org) return NextResponse.json({ error: "Organization not found." }, { status: 404 });

    const vendor = await prisma.vendor.findFirst({
      where: { id: params.id, organizationId: org.id },
    });
    if (!vendor) {
      return NextResponse.json({ error: "Vendor not found." }, { status: 404 });
    }
    return NextResponse.json({ vendor: toVendorDTO(vendor) });
  } catch (error) {
    console.error("GET /api/vendors/[id] error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to load vendor.") },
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

    const existing = await prisma.vendor.findFirst({
      where: { id: params.id, organizationId: org.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Vendor not found." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = vendorUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const merged = {
      category: data.category ?? existing.category,
      personalDataAccessed: data.personalDataAccessed ?? existing.personalDataAccessed,
      processingLocation: data.processingLocation ?? existing.processingLocation,
      contractStatus: data.contractStatus ?? existing.contractStatus,
      securityAssessmentStatus: data.securityAssessmentStatus ?? existing.securityAssessmentStatus,
      encryptionEnabled: data.encryptionEnabled ?? existing.encryptionEnabled,
      accessControlEnabled: data.accessControlEnabled ?? existing.accessControlEnabled,
    };
    const risk = calculateVendorRisk(merged);

    const updated = await prisma.vendor.update({
      where: { id: existing.id },
      data: {
        ...(data.vendorName !== undefined ? { vendorName: data.vendorName } : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.services !== undefined ? { services: data.services } : {}),
        ...(data.personalDataAccessed !== undefined
          ? { personalDataAccessed: JSON.stringify(data.personalDataAccessed) }
          : {}),
        ...(data.dataSharingPurpose !== undefined
          ? { dataSharingPurpose: data.dataSharingPurpose }
          : {}),
        ...(data.processingLocation !== undefined
          ? { processingLocation: data.processingLocation }
          : {}),
        ...(data.contractStatus !== undefined ? { contractStatus: data.contractStatus } : {}),
        ...(data.securityAssessmentStatus !== undefined
          ? { securityAssessmentStatus: data.securityAssessmentStatus }
          : {}),
        ...(data.encryptionEnabled !== undefined ? { encryptionEnabled: data.encryptionEnabled } : {}),
        ...(data.accessControlEnabled !== undefined
          ? { accessControlEnabled: data.accessControlEnabled }
          : {}),
        ...(data.lastAssessmentDate !== undefined
          ? { lastAssessmentDate: data.lastAssessmentDate ? new Date(data.lastAssessmentDate) : null }
          : {}),
        riskScore: risk.score,
        riskLevel: risk.level,
        riskFactorsJson: JSON.stringify(risk.factors),
      },
    });

    await recomputeOrganizationRiskScores(org.id);

    return NextResponse.json({ vendor: toVendorDTO(updated) });
  } catch (error) {
    console.error("PATCH /api/vendors/[id] error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to update vendor.") },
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

    const existing = await prisma.vendor.findFirst({
      where: { id: params.id, organizationId: org.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Vendor not found." }, { status: 404 });
    }

    await prisma.vendor.delete({ where: { id: existing.id } });
    await recomputeOrganizationRiskScores(org.id);
    return NextResponse.json({ deleted: true, id: existing.id });
  } catch (error) {
    console.error("DELETE /api/vendors/[id] error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to delete vendor.") },
      { status: 500 }
    );
  }
}
