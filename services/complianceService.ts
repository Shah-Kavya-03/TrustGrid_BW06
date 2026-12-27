import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/database/prisma";
import { getActiveOrganization } from "@/lib/organization";
import { parseJsonArray } from "@/lib/utils";
import { calculateAssetRisk, calculateVendorRisk } from "@/compliance-engine/risk/riskScorer";
import { runComplianceAssessment } from "@/compliance-engine/assessment/assessmentEngine";
import { buildRemediationsFromFindings } from "@/compliance-engine/recommendations/recommendationEngine";
import { detectBaselineDrift } from "@/compliance-engine/drift/driftDetector";
import type {
  DataAssetDTO,
  VendorDTO,
  RiskFactor,
  RiskLevel,
  FrameworkScore,
  DashboardData,
  AssessmentFindingDTO,
  RemediationActionDTO,
  DriftEventDTO,
} from "@/types";

export function toAssetDTO(asset: {
  id: string;
  organizationId: string;
  assetName: string;
  description: string;
  department: string;
  dataCategory: string;
  dataFields: string;
  processingPurpose: string;
  collectionMethod: string;
  storageLocation: string;
  retentionPeriod: string;
  retentionMonths: number;
  logRetentionDays: number;
  estimatedRecords: number;
  dataOwner: string;
  thirdPartySharing: boolean;
  linkedVendorIds: string;
  encryptionEnabled: boolean;
  accessControlEnabled: boolean;
  loggingEnabled: boolean;
  consentStatus: string;
  evidenceAvailable: boolean;
  expectedEncryption: boolean;
  expectedAccessControl: boolean;
  expectedLogging: boolean;
  expectedLogRetention: number;
  riskScore: number;
  riskLevel: string;
  riskFactorsJson: string;
  createdAt: Date;
  updatedAt: Date;
}): DataAssetDTO {
  return {
    id: asset.id,
    organizationId: asset.organizationId,
    assetName: asset.assetName,
    description: asset.description,
    department: asset.department,
    dataCategory: asset.dataCategory,
    dataFields: parseJsonArray<string>(asset.dataFields),
    processingPurpose: asset.processingPurpose,
    collectionMethod: asset.collectionMethod,
    storageLocation: asset.storageLocation,
    retentionPeriod: asset.retentionPeriod,
    retentionMonths: asset.retentionMonths,
    logRetentionDays: asset.logRetentionDays,
    estimatedRecords: asset.estimatedRecords,
    dataOwner: asset.dataOwner,
    thirdPartySharing: asset.thirdPartySharing,
    linkedVendorIds: parseJsonArray<string>(asset.linkedVendorIds),
    encryptionEnabled: asset.encryptionEnabled,
    accessControlEnabled: asset.accessControlEnabled,
    loggingEnabled: asset.loggingEnabled,
    consentStatus: asset.consentStatus,
    evidenceAvailable: asset.evidenceAvailable,
    expectedEncryption: asset.expectedEncryption,
    expectedAccessControl: asset.expectedAccessControl,
    expectedLogging: asset.expectedLogging,
    expectedLogRetention: asset.expectedLogRetention,
    riskScore: asset.riskScore,
    riskLevel: asset.riskLevel as RiskLevel,
    riskFactors: parseJsonArray<RiskFactor>(asset.riskFactorsJson),
    createdAt: asset.createdAt.toISOString(),
    updatedAt: asset.updatedAt.toISOString(),
  };
}

export function toVendorDTO(vendor: {
  id: string;
  organizationId: string;
  vendorName: string;
  category: string;
  services: string;
  personalDataAccessed: string;
  dataSharingPurpose: string;
  processingLocation: string;
  contractStatus: string;
  securityAssessmentStatus: string;
  encryptionEnabled: boolean;
  accessControlEnabled: boolean;
  lastAssessmentDate: Date | null;
  riskScore: number;
  riskLevel: string;
  riskFactorsJson: string;
  createdAt: Date;
  updatedAt: Date;
}): VendorDTO {
  return {
    id: vendor.id,
    organizationId: vendor.organizationId,
    vendorName: vendor.vendorName,
    category: vendor.category,
    services: vendor.services,
    personalDataAccessed: parseJsonArray<string>(vendor.personalDataAccessed),
    dataSharingPurpose: vendor.dataSharingPurpose,
    processingLocation: vendor.processingLocation,
    contractStatus: vendor.contractStatus,
    securityAssessmentStatus: vendor.securityAssessmentStatus,
    encryptionEnabled: vendor.encryptionEnabled,
    accessControlEnabled: vendor.accessControlEnabled,
    lastAssessmentDate: vendor.lastAssessmentDate ? vendor.lastAssessmentDate.toISOString() : null,
    riskScore: vendor.riskScore,
    riskLevel: vendor.riskLevel as RiskLevel,
    riskFactors: parseJsonArray<RiskFactor>(vendor.riskFactorsJson),
    createdAt: vendor.createdAt.toISOString(),
    updatedAt: vendor.updatedAt.toISOString(),
  };
}

export async function recomputeOrganizationRiskScores(organizationId: string) {
  const vendors = await prisma.vendor.findMany({
    where: { organizationId },
    orderBy: { vendorName: "asc" },
  });
  const vendorRiskMap = new Map<string, number>();
  const vendorUpdates: Prisma.PrismaPromise<unknown>[] = [];
  const nextVendors = [];

  for (const v of vendors) {
    const scored = calculateVendorRisk(v);
    const factorsJson = JSON.stringify(scored.factors);
    vendorRiskMap.set(v.id, scored.score);
    nextVendors.push({
      ...v,
      riskScore: scored.score,
      riskLevel: scored.level,
      riskFactorsJson: factorsJson,
    });
    // Skip redundant DB writes when risk score and factors are unchanged
    if (
      v.riskScore !== scored.score ||
      v.riskLevel !== scored.level ||
      v.riskFactorsJson !== factorsJson
    ) {
      vendorUpdates.push(
        prisma.vendor.update({
          where: { id: v.id },
          data: {
            riskScore: scored.score,
            riskLevel: scored.level,
            riskFactorsJson: factorsJson,
          },
        })
      );
    }
  }
  if (vendorUpdates.length > 0) {
    await prisma.$transaction(vendorUpdates);
  }

  const assets = await prisma.dataAsset.findMany({
    where: { organizationId },
    orderBy: { assetName: "asc" },
  });
  const assetUpdates: Prisma.PrismaPromise<unknown>[] = [];
  const nextAssets = [];

  for (const a of assets) {
    const scored = calculateAssetRisk(a, vendorRiskMap);
    const factorsJson = JSON.stringify(scored.factors);
    nextAssets.push({
      ...a,
      riskScore: scored.score,
      riskLevel: scored.level,
      riskFactorsJson: factorsJson,
    });
    if (
      a.riskScore !== scored.score ||
      a.riskLevel !== scored.level ||
      a.riskFactorsJson !== factorsJson
    ) {
      assetUpdates.push(
        prisma.dataAsset.update({
          where: { id: a.id },
          data: {
            riskScore: scored.score,
            riskLevel: scored.level,
            riskFactorsJson: factorsJson,
          },
        })
      );
    }
  }
  if (assetUpdates.length > 0) {
    await prisma.$transaction(assetUpdates);
  }

  return { vendors: nextVendors, assets: nextAssets };
}

export async function executeAndPersistAssessment(
  organizationId: string,
  assessmentName?: string
) {
  const org = await prisma.organization.findUnique({ where: { id: organizationId } });
  if (!org) throw new Error("Organization not found.");

  // Reuse already-fetched and recomputed assets/vendors instead of querying them twice
  const { assets, vendors } = await recomputeOrganizationRiskScores(organizationId);
  const requirements = await prisma.regulatoryRequirement.findMany({
    orderBy: { requirementCode: "asc" },
  });

  const result = runComplianceAssessment(org, assets, vendors, requirements);

  const label =
    assessmentName && assessmentName.trim().length > 0
      ? assessmentName.trim()
      : `Readiness Assessment — ${new Date().toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })}`;

  const created = await prisma.assessment.create({
    data: {
      organizationId,
      assessmentName: label,
      complianceScore: result.complianceScore,
      frameworkScoresJson: JSON.stringify(result.frameworkScores),
      totalFindings: result.counts.total,
      compliantCount: result.counts.compliant,
      partialCount: result.counts.partial,
      nonCompliantCount: result.counts.nonCompliant,
      needsReviewCount: result.counts.needsReview,
      notApplicableCount: result.counts.notApplicable,
      status: "Completed",
    },
  });

  // Batch insert all findings in a single DB round-trip (avoids ~50 sequential creates)
  if (result.findings.length > 0) {
    await prisma.assessmentFinding.createMany({
      data: result.findings.map((f) => ({
        assessmentId: created.id,
        requirementId: f.requirementId,
        assetId: f.assetId,
        vendorId: f.vendorId,
        dedupeKey: f.dedupeKey,
        findingTitle: f.findingTitle,
        description: f.description,
        evidenceSummary: f.evidenceSummary,
        status: f.status,
        severity: f.severity,
        riskScore: f.riskScore,
        recommendation: f.recommendation,
      })),
    });
  }

  const persistedFindings = await prisma.assessmentFinding.findMany({
    where: { assessmentId: created.id },
    select: { id: true, dedupeKey: true },
  });
  const findingIdByKey = new Map(persistedFindings.map((f) => [f.dedupeKey, f.id]));

  // Generate or link remediation actions in batch while preserving user-managed statuses
  const generatedRemediations = buildRemediationsFromFindings(result.findings);
  const existingRemediations = await prisma.remediationAction.findMany({
    select: { id: true, dedupeKey: true, findingId: true, priority: true, rationale: true },
  });
  const existingByKey = new Map(existingRemediations.map((r) => [r.dedupeKey, r]));

  const toCreate: Prisma.RemediationActionCreateManyInput[] = [];
  const toUpdate: Prisma.PrismaPromise<unknown>[] = [];

  for (const rem of generatedRemediations) {
    const findingId = findingIdByKey.get(rem.dedupeKey) ?? null;
    const existing = existingByKey.get(rem.dedupeKey);
    if (existing) {
      if (
        existing.findingId !== findingId ||
        existing.priority !== rem.priority ||
        existing.rationale !== rem.rationale
      ) {
        toUpdate.push(
          prisma.remediationAction.update({
            where: { id: existing.id },
            data: {
              findingId,
              priority: rem.priority,
              rationale: rem.rationale,
            },
          })
        );
      }
    } else {
      toCreate.push({
        findingId,
        dedupeKey: rem.dedupeKey,
        actionDescription: rem.actionDescription,
        rationale: rem.rationale,
        assignedTo: rem.assignedTo,
        priority: rem.priority,
        dueDate: rem.dueDate,
        status: "Open",
      });
    }
  }

  if (toCreate.length > 0) {
    await prisma.remediationAction.createMany({ data: toCreate });
  }
  if (toUpdate.length > 0) {
    await prisma.$transaction(toUpdate);
  }

  return created;
}

export async function runBaselineDriftScan(organizationId: string) {
  const assets = await prisma.dataAsset.findMany({ where: { organizationId } });
  const createdEvents = [];

  for (const asset of assets) {
    const drifts = detectBaselineDrift(asset);
    for (const d of drifts) {
      const duplicate = await prisma.driftEvent.findFirst({
        where: {
          assetId: asset.id,
          parameterName: d.parameterName,
          currentValue: d.currentValue,
          status: { in: ["Open", "Acknowledged"] },
        },
      });
      if (!duplicate) {
        const ev = await prisma.driftEvent.create({
          data: {
            assetId: asset.id,
            parameterName: d.parameterName,
            previousValue: d.previousValue,
            currentValue: d.currentValue,
            severity: d.severity,
            recommendation: d.recommendation,
            source: "Baseline Scan",
            status: "Open",
          },
          include: { asset: { select: { assetName: true } } },
        });
        createdEvents.push(ev);
      }
    }
  }

  return createdEvents;
}

export async function getDashboardData(): Promise<DashboardData> {
  const org = await getActiveOrganization();
  if (!org) {
    return {
      organizationName: "No Organization Configured",
      totals: {
        assets: 0,
        vendors: 0,
        complianceScore: 0,
        criticalFindings: 0,
        highFindings: 0,
        mediumFindings: 0,
        lowFindings: 0,
        openRemediations: 0,
        inProgressRemediations: 0,
        openDriftEvents: 0,
      },
      latestAssessment: null,
      frameworkScores: [],
      riskDistribution: [
        { name: "Critical", count: 0, color: "#dc2626" },
        { name: "High", count: 0, color: "#ea580c" },
        { name: "Medium", count: 0, color: "#d97706" },
        { name: "Low", count: 0, color: "#16a34a" },
      ],
      recentFindings: [],
      recentRemediations: [],
      recentDriftEvents: [],
    };
  }

  // Run sequentially to avoid saturating Supabase Free Tier connection pool limits
  const assetCount = await prisma.dataAsset.count({ where: { organizationId: org.id } });
  const vendorCount = await prisma.vendor.count({ where: { organizationId: org.id } });
  const latestAssessment = await prisma.assessment.findFirst({
    where: { organizationId: org.id },
    orderBy: { createdAt: "desc" },
  });
  const openRemediations = await prisma.remediationAction.count({ where: { status: "Open" } });
  const inProgressRemediations = await prisma.remediationAction.count({
    where: { status: "In Progress" },
  });
  const openDriftEvents = await prisma.driftEvent.count({
    where: { status: { in: ["Open", "Acknowledged"] }, asset: { organizationId: org.id } },
  });
  const recentRemediationsRaw = await prisma.remediationAction.findMany({
    orderBy: { updatedAt: "desc" },
    take: 6,
    include: {
      finding: {
        select: {
          findingTitle: true,
          status: true,
          severity: true,
          requirement: { select: { requirementCode: true, framework: true } },
          asset: { select: { assetName: true } },
          vendor: { select: { vendorName: true } },
        },
      },
    },
  });
  const recentDriftRaw = await prisma.driftEvent.findMany({
    where: { asset: { organizationId: org.id } },
    orderBy: { detectedAt: "desc" },
    take: 6,
    include: { asset: { select: { assetName: true } } },
  });

  let criticalFindings = 0;
  let highFindings = 0;
  let mediumFindings = 0;
  let lowFindings = 0;
  let recentFindings: AssessmentFindingDTO[] = [];
  let frameworkScores: FrameworkScore[] = [];

  if (latestAssessment) {
    frameworkScores = parseJsonArray<FrameworkScore>(latestAssessment.frameworkScoresJson);

    const findings = await prisma.assessmentFinding.findMany({
      where: { assessmentId: latestAssessment.id },
      orderBy: [{ riskScore: "desc" }, { createdAt: "desc" }],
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
    });

    for (const f of findings) {
      if (f.status === "Compliant" || f.status === "Not Applicable") {
        if (f.status === "Compliant") lowFindings++;
        continue;
      }
      if (f.severity === "Critical") criticalFindings++;
      else if (f.severity === "High") highFindings++;
      else if (f.severity === "Medium") mediumFindings++;
      else lowFindings++;
    }

    recentFindings = findings
      .filter((f) => f.status !== "Compliant" && f.status !== "Not Applicable")
      .slice(0, 7)
      .map((f) => ({
        id: f.id,
        assessmentId: f.assessmentId,
        requirementId: f.requirementId,
        assetId: f.assetId,
        vendorId: f.vendorId,
        findingTitle: f.findingTitle,
        description: f.description,
        evidenceSummary: f.evidenceSummary,
        status: f.status as AssessmentFindingDTO["status"],
        severity: f.severity as RiskLevel,
        riskScore: f.riskScore,
        recommendation: f.recommendation,
        createdAt: f.createdAt.toISOString(),
        requirement: f.requirement,
        asset: f.asset,
        vendor: f.vendor,
      }));
  }

  const recentRemediations: RemediationActionDTO[] = recentRemediationsRaw.map((r) => ({
    id: r.id,
    findingId: r.findingId,
    actionDescription: r.actionDescription,
    rationale: r.rationale,
    assignedTo: r.assignedTo,
    priority: r.priority as RiskLevel,
    dueDate: r.dueDate ? r.dueDate.toISOString() : null,
    status: r.status as RemediationActionDTO["status"],
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    finding: r.finding,
  }));

  const recentDriftEvents: DriftEventDTO[] = recentDriftRaw.map((d) => ({
    id: d.id,
    assetId: d.assetId,
    assetName: d.asset.assetName,
    parameterName: d.parameterName,
    previousValue: d.previousValue,
    currentValue: d.currentValue,
    severity: d.severity as RiskLevel,
    recommendation: d.recommendation,
    source: d.source,
    status: d.status as DriftEventDTO["status"],
    detectedAt: d.detectedAt.toISOString(),
    resolvedAt: d.resolvedAt ? d.resolvedAt.toISOString() : null,
  }));

  return {
    organizationName: org.name,
    totals: {
      assets: assetCount,
      vendors: vendorCount,
      complianceScore: latestAssessment?.complianceScore ?? 0,
      criticalFindings,
      highFindings,
      mediumFindings,
      lowFindings,
      openRemediations,
      inProgressRemediations,
      openDriftEvents,
    },
    latestAssessment: latestAssessment
      ? {
          id: latestAssessment.id,
          assessmentName: latestAssessment.assessmentName,
          complianceScore: latestAssessment.complianceScore,
          createdAt: latestAssessment.createdAt.toISOString(),
          compliantCount: latestAssessment.compliantCount,
          partialCount: latestAssessment.partialCount,
          nonCompliantCount: latestAssessment.nonCompliantCount,
          needsReviewCount: latestAssessment.needsReviewCount,
        }
      : null,
    frameworkScores,
    riskDistribution: [
      { name: "Critical", count: criticalFindings, color: "#dc2626" },
      { name: "High", count: highFindings, color: "#ea580c" },
      { name: "Medium", count: mediumFindings, color: "#d97706" },
      { name: "Low", count: lowFindings, color: "#16a34a" },
    ],
    recentFindings,
    recentRemediations,
    recentDriftEvents,
  };
}
