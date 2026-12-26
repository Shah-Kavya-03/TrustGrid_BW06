import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { getActiveOrganization } from "@/lib/organization";
import { formatDate, parseJsonArray, toCsv, getSafeErrorMessage } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: { type: string } }
) {
  try {
    const org = await getActiveOrganization();
    if (!org) {
      return NextResponse.json({ error: "Organization not found." }, { status: 404 });
    }

    const type = params.type.toLowerCase();
    let filename = "trustgrid-export.csv";
    let csv = "";

    if (type === "assets" || type === "inventory") {
      filename = "trustgrid-personal-data-inventory.csv";
      const rows = await prisma.dataAsset.findMany({
        where: { organizationId: org.id },
        orderBy: { riskScore: "desc" },
      });
      csv = toCsv(
        [
          "Asset Name",
          "Department",
          "Category",
          "Personal Data Fields",
          "Processing Purpose",
          "Collection Method",
          "Storage Location",
          "Retention Period",
          "Log Retention (Days)",
          "Estimated Records",
          "Data Owner",
          "Third-Party Sharing",
          "Encryption",
          "Access Control",
          "Logging",
          "Consent Status",
          "Risk Score",
          "Risk Level",
        ],
        rows.map((a) => [
          a.assetName,
          a.department,
          a.dataCategory,
          parseJsonArray<string>(a.dataFields).join("; "),
          a.processingPurpose,
          a.collectionMethod,
          a.storageLocation,
          a.retentionPeriod,
          a.logRetentionDays,
          a.estimatedRecords,
          a.dataOwner,
          a.thirdPartySharing ? "Yes" : "No",
          a.encryptionEnabled ? "Enabled" : "Disabled",
          a.accessControlEnabled ? "Enabled" : "Disabled",
          a.loggingEnabled ? "Enabled" : "Disabled",
          a.consentStatus,
          a.riskScore,
          a.riskLevel,
        ])
      );
    } else if (type === "vendors") {
      filename = "trustgrid-vendor-records.csv";
      const rows = await prisma.vendor.findMany({
        where: { organizationId: org.id },
        orderBy: { riskScore: "desc" },
      });
      csv = toCsv(
        [
          "Vendor Name",
          "Category",
          "Services",
          "Personal Data Accessed",
          "Data-Sharing Purpose",
          "Processing Location",
          "Contract Status",
          "Security Assessment Status",
          "Encryption",
          "Access Control",
          "Last Assessment Date",
          "Risk Score",
          "Risk Level",
        ],
        rows.map((v) => [
          v.vendorName,
          v.category,
          v.services,
          parseJsonArray<string>(v.personalDataAccessed).join("; "),
          v.dataSharingPurpose,
          v.processingLocation,
          v.contractStatus,
          v.securityAssessmentStatus,
          v.encryptionEnabled ? "Enabled" : "Disabled",
          v.accessControlEnabled ? "Enabled" : "Disabled",
          formatDate(v.lastAssessmentDate),
          v.riskScore,
          v.riskLevel,
        ])
      );
    } else if (type === "findings") {
      filename = "trustgrid-assessment-findings.csv";
      const latest = await prisma.assessment.findFirst({
        where: { organizationId: org.id },
        orderBy: { createdAt: "desc" },
      });
      const rows = latest
        ? await prisma.assessmentFinding.findMany({
            where: { assessmentId: latest.id },
            orderBy: { riskScore: "desc" },
            include: {
              requirement: true,
              asset: { select: { assetName: true } },
              vendor: { select: { vendorName: true } },
            },
          })
        : [];
      csv = toCsv(
        [
          "Requirement Code",
          "Framework",
          "Legal Reference",
          "Target",
          "Finding Title",
          "Status",
          "Severity",
          "Risk Score",
          "Evidence Summary",
          "Description",
          "Recommendation",
        ],
        rows.map((f) => [
          f.requirement.requirementCode,
          f.requirement.framework,
          f.requirement.legalReference,
          f.asset?.assetName ?? f.vendor?.vendorName ?? org.name,
          f.findingTitle,
          f.status,
          f.severity,
          f.riskScore,
          f.evidenceSummary,
          f.description,
          f.recommendation,
        ])
      );
    } else if (type === "remediation") {
      filename = "trustgrid-remediation-actions.csv";
      const rows = await prisma.remediationAction.findMany({
        orderBy: { updatedAt: "desc" },
        include: {
          finding: {
            select: {
              findingTitle: true,
              requirement: { select: { requirementCode: true, framework: true } },
            },
          },
        },
      });
      csv = toCsv(
        [
          "Action Description",
          "Requirement Code",
          "Framework",
          "Linked Finding",
          "Priority",
          "Assigned To",
          "Status",
          "Due Date",
          "Rationale",
        ],
        rows.map((r) => [
          r.actionDescription,
          r.finding?.requirement?.requirementCode ?? "Manual",
          r.finding?.requirement?.framework ?? "—",
          r.finding?.findingTitle ?? "—",
          r.priority,
          r.assignedTo,
          r.status,
          formatDate(r.dueDate),
          r.rationale,
        ])
      );
    } else {
      return NextResponse.json(
        { error: "Unsupported export type. Use assets, vendors, findings, or remediation." },
        { status: 400 }
      );
    }

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/exports/[type] error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to generate CSV export.") },
      { status: 500 }
    );
  }
}
