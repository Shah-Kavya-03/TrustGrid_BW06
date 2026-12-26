import { NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { getActiveOrganization } from "@/lib/organization";
import { toAssetDTO, toVendorDTO } from "@/services/complianceService";
import { LEGAL_DISCLAIMER } from "@/lib/constants/regulatory";
import { parseJsonArray, getSafeErrorMessage } from "@/lib/utils";
import type { FrameworkScore } from "@/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const org = await getActiveOrganization();
    if (!org) {
      return NextResponse.json({ error: "Organization not found." }, { status: 404 });
    }

    const [assetsRaw, vendorsRaw, latestAssessment, driftEventsRaw, remediationsRaw] =
      await Promise.all([
        prisma.dataAsset.findMany({
          where: { organizationId: org.id },
          orderBy: { riskScore: "desc" },
        }),
        prisma.vendor.findMany({
          where: { organizationId: org.id },
          orderBy: { riskScore: "desc" },
        }),
        prisma.assessment.findFirst({
          where: { organizationId: org.id },
          orderBy: { createdAt: "desc" },
          include: {
            findings: {
              orderBy: [{ riskScore: "desc" }, { findingTitle: "asc" }],
              include: {
                requirement: {
                  select: {
                    requirementCode: true,
                    framework: true,
                    title: true,
                    legalReference: true,
                  },
                },
                asset: { select: { assetName: true } },
                vendor: { select: { vendorName: true } },
              },
            },
          },
        }),
        prisma.driftEvent.findMany({
          where: { asset: { organizationId: org.id } },
          orderBy: { detectedAt: "desc" },
          include: { asset: { select: { assetName: true } } },
        }),
        prisma.remediationAction.findMany({
          orderBy: { updatedAt: "desc" },
        }),
      ]);

    const frameworkScores = latestAssessment
      ? parseJsonArray<FrameworkScore>(latestAssessment.frameworkScoresJson)
      : [];

    const findings = latestAssessment ? latestAssessment.findings : [];
    const gaps = findings.filter(
      (f) => f.status !== "Compliant" && f.status !== "Not Applicable"
    );
    const highPriorityFindings = gaps.filter(
      (f) => f.severity === "Critical" || f.severity === "High"
    );

    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      organization: {
        name: org.name,
        industry: org.industry,
        country: org.country,
        dpoName: org.dpoName,
        dpoEmail: org.dpoEmail,
        grievanceOfficerContact: org.grievanceOfficerContact,
        certInPocEmail: org.certInPocEmail,
      },
      assessment: latestAssessment
        ? {
            id: latestAssessment.id,
            assessmentName: latestAssessment.assessmentName,
            complianceScore: latestAssessment.complianceScore,
            createdAt: latestAssessment.createdAt.toISOString(),
            totalFindings: latestAssessment.totalFindings,
            compliantCount: latestAssessment.compliantCount,
            partialCount: latestAssessment.partialCount,
            nonCompliantCount: latestAssessment.nonCompliantCount,
            needsReviewCount: latestAssessment.needsReviewCount,
            notApplicableCount: latestAssessment.notApplicableCount,
          }
        : null,
      frameworkScores,
      assets: assetsRaw.map(toAssetDTO),
      vendors: vendorsRaw.map(toVendorDTO),
      complianceGaps: gaps.map((f) => ({
        id: f.id,
        requirementCode: f.requirement.requirementCode,
        framework: f.requirement.framework,
        legalReference: f.requirement.legalReference,
        target: f.asset?.assetName ?? f.vendor?.vendorName ?? org.name,
        findingTitle: f.findingTitle,
        status: f.status,
        severity: f.severity,
        riskScore: f.riskScore,
        recommendation: f.recommendation,
      })),
      criticalAndHighFindings: highPriorityFindings.map((f) => ({
        requirementCode: f.requirement.requirementCode,
        framework: f.requirement.framework,
        findingTitle: f.findingTitle,
        description: f.description,
        severity: f.severity,
        status: f.status,
        riskScore: f.riskScore,
        recommendation: f.recommendation,
      })),
      driftEvents: driftEventsRaw.map((d) => ({
        id: d.id,
        assetName: d.asset.assetName,
        parameterName: d.parameterName,
        previousValue: d.previousValue,
        currentValue: d.currentValue,
        severity: d.severity,
        status: d.status,
        source: d.source,
        recommendation: d.recommendation,
        detectedAt: d.detectedAt.toISOString(),
      })),
      remediations: remediationsRaw.map((r) => ({
        id: r.id,
        actionDescription: r.actionDescription,
        rationale: r.rationale,
        assignedTo: r.assignedTo,
        priority: r.priority,
        status: r.status,
        dueDate: r.dueDate ? r.dueDate.toISOString() : null,
      })),
      disclaimer: LEGAL_DISCLAIMER,
    });
  } catch (error) {
    console.error("GET /api/reports/data error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to assemble report data.") },
      { status: 500 }
    );
  }
}
