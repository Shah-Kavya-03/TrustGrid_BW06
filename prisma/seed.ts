import { PrismaClient } from "@prisma/client";
import { REGULATORY_REQUIREMENTS_SEED } from "../lib/constants/regulatory";
import { calculateAssetRisk, calculateVendorRisk } from "../compliance-engine/risk/riskScorer";
import { runComplianceAssessment } from "../compliance-engine/assessment/assessmentEngine";
import { buildRemediationsFromFindings } from "../compliance-engine/recommendations/recommendationEngine";
import { detectBaselineDrift } from "../compliance-engine/drift/driftDetector";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding TrustGrid database with synthetic demonstration data...");

  // 1. Organization: Apex Technologies Pvt. Ltd.
  const org = await prisma.organization.upsert({
    where: { id: "org-apex-001" },
    update: {},
    create: {
      id: "org-apex-001",
      name: "Apex Technologies Pvt. Ltd.",
      industry: "Enterprise SaaS & IT Services",
      country: "India",
      dpoName: "Priya Sharma",
      dpoEmail: "dpo@apex-tech.example",
      grievanceOfficerContact: "grievance@apex-tech.example | +91-80-4000-0100 (Synthetic)",
      certInPocEmail: "certin-poc@apex-tech.example",
      ntpSyncConfigured: true,
      incidentResponsePlan: true,
      privacyNoticePublished: true,
      breachNotificationSop: false,
      grievancePortalActive: true,
      ollamaBaseUrl: "http://127.0.0.1:11434",
      ollamaModel: "llama3.2",
    },
  });

  // 2. Sample Users
  const users = [
    {
      id: "usr-001",
      organizationId: org.id,
      name: "Priya Sharma",
      email: "priya.sharma@apex-tech.example",
      role: "Data Protection Officer",
    },
    {
      id: "usr-002",
      organizationId: org.id,
      name: "Rohan Kulkarni",
      email: "rohan.kulkarni@apex-tech.example",
      role: "Security Lead",
    },
    {
      id: "usr-003",
      organizationId: org.id,
      name: "Meera Nair",
      email: "meera.nair@apex-tech.example",
      role: "Compliance Analyst",
    },
  ];
  const existingUsers = await prisma.user.findMany({ select: { email: true } });
  const existingUserEmails = new Set(existingUsers.map((u) => u.email));
  const missingUsers = users.filter((u) => !existingUserEmails.has(u.email));
  if (missingUsers.length > 0) {
    await prisma.user.createMany({ data: missingUsers });
  }

  // 3. Regulatory Requirements (DPDP Act 2023, DPDP Rules 2025, CERT-In Directions 2022)
  const existingReqs = await prisma.regulatoryRequirement.findMany({
    select: { requirementCode: true },
  });
  const existingReqCodes = new Set(existingReqs.map((r) => r.requirementCode));
  const missingReqs = REGULATORY_REQUIREMENTS_SEED.filter(
    (req) => !existingReqCodes.has(req.requirementCode)
  );
  if (missingReqs.length > 0) {
    await prisma.regulatoryRequirement.createMany({ data: missingReqs });
  }

  // 4. Vendors (Synthetic)
  const vendorSeedData = [
    {
      id: "vnd-cloud-001",
      organizationId: org.id,
      vendorName: "NimbusCloud Hosting Pvt. Ltd.",
      category: "Cloud Hosting Provider",
      services: "Managed Kubernetes, PostgreSQL hosting, object storage, and backup services.",
      personalDataAccessed: JSON.stringify(["Name", "Email", "Phone", "Employee ID", "Support Logs"]),
      dataSharingPurpose: "Primary production infrastructure hosting in Mumbai region.",
      processingLocation: "India (Mumbai ap-south-1)",
      contractStatus: "Active - DPA Signed",
      securityAssessmentStatus: "Approved",
      encryptionEnabled: true,
      accessControlEnabled: true,
      lastAssessmentDate: new Date("2026-10-15"),
    },
    {
      id: "vnd-payroll-002",
      organizationId: org.id,
      vendorName: "PayPulse Payroll Services",
      category: "Payroll Processing Vendor",
      services: "Automated monthly salary processing, tax deductions, and statutory payslip generation.",
      personalDataAccessed: JSON.stringify(["Employee Name", "Employee ID", "Salary Information", "Bank Details", "PAN"]),
      dataSharingPurpose: "Third-party payroll computation and bank disbursement support.",
      processingLocation: "India (Bengaluru)",
      contractStatus: "Renewal Due",
      securityAssessmentStatus: "In Review",
      encryptionEnabled: true,
      accessControlEnabled: false,
      lastAssessmentDate: new Date("2026-04-20"),
    },
    {
      id: "vnd-support-003",
      organizationId: org.id,
      vendorName: "HelpDeskFlow SaaS",
      category: "Customer Support Software Provider",
      services: "Cloud ticketing portal, email routing, and customer conversation history.",
      personalDataAccessed: JSON.stringify(["Customer Name", "Email", "Phone", "Support Messages"]),
      dataSharingPurpose: "Customer issue tracking and support SLA management.",
      processingLocation: "Outside India (EU / US Multi-Region)",
      contractStatus: "Active - No DPA",
      securityAssessmentStatus: "Pending",
      encryptionEnabled: false,
      accessControlEnabled: true,
      lastAssessmentDate: new Date("2025-11-10"),
    },
  ];

  const vendorRiskMap = new Map<string, number>();
  const vendorRowsToInsert = vendorSeedData.map((v) => {
    const scored = calculateVendorRisk(v);
    vendorRiskMap.set(v.id, scored.score);
    return {
      ...v,
      riskScore: scored.score,
      riskLevel: scored.level,
      riskFactorsJson: JSON.stringify(scored.factors),
    };
  });
  const existingVendors = await prisma.vendor.findMany({ select: { id: true } });
  const existingVendorIds = new Set(existingVendors.map((v) => v.id));
  const missingVendors = vendorRowsToInsert.filter((v) => !existingVendorIds.has(v.id));
  if (missingVendors.length > 0) {
    await prisma.vendor.createMany({ data: missingVendors });
  }

  // 5. Personal Data Assets (Matches prompt examples + 2 additional realistic synthetic systems)
  const assetSeedData = [
    {
      id: "ast-emp-001",
      organizationId: org.id,
      assetName: "Employee Management System",
      description: "Internal HR platform storing employee profiles, onboarding records, and directory details.",
      department: "Human Resources",
      dataCategory: "HR / Employee",
      dataFields: JSON.stringify(["Name", "Email", "Phone", "Employee ID"]),
      processingPurpose: "Employee administration, HR communications, and statutory recordkeeping.",
      collectionMethod: "HR Onboarding Portal",
      storageLocation: "AWS ap-south-1 (Mumbai, India)",
      retentionPeriod: "3 years after employment separation",
      retentionMonths: 36,
      logRetentionDays: 365,
      estimatedRecords: 1250,
      dataOwner: "HR Operations Lead",
      thirdPartySharing: true,
      linkedVendorIds: JSON.stringify(["vnd-cloud-001"]),
      encryptionEnabled: true,
      accessControlEnabled: true,
      loggingEnabled: true,
      consentStatus: "Not Required (Legitimate Use)",
      evidenceAvailable: true,
      expectedEncryption: true,
      expectedAccessControl: true,
      expectedLogging: true,
      expectedLogRetention: 180,
    },
    {
      id: "ast-sup-002",
      organizationId: org.id,
      assetName: "Customer Support Portal",
      description: "External helpdesk application storing customer tickets, attachments, and troubleshooting threads.",
      department: "Customer Operations",
      dataCategory: "Customer Support",
      dataFields: JSON.stringify(["Name", "Email", "Phone", "Support Messages"]),
      processingPurpose: "Customer support ticket resolution and service quality tracking.",
      collectionMethod: "Web Portal & Email",
      storageLocation: "EU/US Multi-Region Cloud",
      retentionPeriod: "24 months post-ticket closure",
      retentionMonths: 24,
      logRetentionDays: 60,
      estimatedRecords: 48000,
      dataOwner: "Support Engineering Manager",
      thirdPartySharing: true,
      linkedVendorIds: JSON.stringify(["vnd-support-003"]),
      encryptionEnabled: false,
      accessControlEnabled: true,
      loggingEnabled: false,
      consentStatus: "Required - Pending",
      evidenceAvailable: true,
      expectedEncryption: true,
      expectedAccessControl: true,
      expectedLogging: true,
      expectedLogRetention: 180,
    },
    {
      id: "ast-pay-003",
      organizationId: org.id,
      assetName: "Payroll Management System",
      description: "Core finance system maintaining compensation packages, tax records, and salary disbursement bank details.",
      department: "Finance",
      dataCategory: "Sensitive Financial",
      dataFields: JSON.stringify(["Employee Name", "Employee ID", "Salary Information", "Bank Details", "PAN"]),
      processingPurpose: "Salary disbursement, PF/ESI deductions, and statutory tax compliance.",
      collectionMethod: "Internal HR Sync & Employee Self-Service",
      storageLocation: "India On-Premise DC (Hyderabad)",
      retentionPeriod: "7 years (statutory financial audit requirement)",
      retentionMonths: 84,
      logRetentionDays: 180,
      estimatedRecords: 1250,
      dataOwner: "Finance Controller",
      thirdPartySharing: true,
      linkedVendorIds: JSON.stringify(["vnd-payroll-002"]),
      encryptionEnabled: true,
      accessControlEnabled: false,
      loggingEnabled: true,
      consentStatus: "Not Required (Legitimate Use)",
      evidenceAvailable: true,
      expectedEncryption: true,
      expectedAccessControl: true,
      expectedLogging: true,
      expectedLogRetention: 180,
    },
    {
      id: "ast-mkt-004",
      organizationId: org.id,
      assetName: "Marketing Leads & Newsletter Database",
      description: "CRM store for webinar registrations, product inquiries, and opt-in newsletter subscribers.",
      department: "Marketing",
      dataCategory: "Marketing & Analytics",
      dataFields: JSON.stringify(["Name", "Email", "Company Name", "Cookie Identifier"]),
      processingPurpose: "Product outreach, event communications, and opt-in marketing updates.",
      collectionMethod: "Public Website Forms",
      storageLocation: "AWS ap-south-1 (Mumbai, India)",
      retentionPeriod: "18 months after last engagement",
      retentionMonths: 18,
      logRetentionDays: 180,
      estimatedRecords: 22500,
      dataOwner: "Marketing Operations Lead",
      thirdPartySharing: false,
      linkedVendorIds: JSON.stringify(["vnd-cloud-001"]),
      encryptionEnabled: true,
      accessControlEnabled: true,
      loggingEnabled: true,
      consentStatus: "Required - Active",
      evidenceAvailable: true,
      expectedEncryption: true,
      expectedAccessControl: true,
      expectedLogging: true,
      expectedLogRetention: 180,
    },
    {
      id: "ast-vnd-005",
      organizationId: org.id,
      assetName: "Vendor Onboarding Portal",
      description: "Procurement system capturing authorized signatory contact details and vendor tax verification documents.",
      department: "Procurement",
      dataCategory: "Procurement / Identity",
      dataFields: JSON.stringify(["Signatory Name", "Email", "Phone", "PAN / Tax ID"]),
      processingPurpose: "Third-party due diligence, KYC verification, and contract execution.",
      collectionMethod: "Vendor Web Portal",
      storageLocation: "India Cloud (Chennai)",
      retentionPeriod: "5 years after contract end",
      retentionMonths: 60,
      logRetentionDays: 120,
      estimatedRecords: 640,
      dataOwner: "Procurement Head",
      thirdPartySharing: false,
      linkedVendorIds: JSON.stringify([]),
      encryptionEnabled: true,
      accessControlEnabled: true,
      loggingEnabled: false,
      consentStatus: "Required - Active",
      evidenceAvailable: false,
      expectedEncryption: true,
      expectedAccessControl: true,
      expectedLogging: true,
      expectedLogRetention: 180,
    },
  ];

  const assetRowsToInsert = assetSeedData.map((a) => {
    const scored = calculateAssetRisk(a, vendorRiskMap);
    return {
      ...a,
      riskScore: scored.score,
      riskLevel: scored.level,
      riskFactorsJson: JSON.stringify(scored.factors),
    };
  });
  const existingAssets = await prisma.dataAsset.findMany({ select: { id: true } });
  const existingAssetIds = new Set(existingAssets.map((a) => a.id));
  const missingAssets = assetRowsToInsert.filter((a) => !existingAssetIds.has(a.id));
  if (missingAssets.length > 0) {
    await prisma.dataAsset.createMany({ data: missingAssets });
  }

  // 6. Seed baseline drift events if none exist yet
  const existingDriftCount = await prisma.driftEvent.count();
  if (existingDriftCount === 0) {
    const seededAssets = await prisma.dataAsset.findMany({ where: { organizationId: org.id } });
    const driftBatch = seededAssets.flatMap((asset) =>
      detectBaselineDrift(asset).map((d) => ({
        assetId: asset.id,
        parameterName: d.parameterName,
        previousValue: d.previousValue,
        currentValue: d.currentValue,
        severity: d.severity,
        recommendation: d.recommendation,
        source: "Baseline Scan",
        status: "Open",
      }))
    );
    if (driftBatch.length > 0) {
      await prisma.driftEvent.createMany({ data: driftBatch });
    }
  }

  // 7. Run initial deterministic compliance assessment if none exist yet
  const existingAssessments = await prisma.assessment.count({ where: { organizationId: org.id } });
  if (existingAssessments === 0) {
    const assets = await prisma.dataAsset.findMany({
      where: { organizationId: org.id },
      orderBy: { assetName: "asc" },
    });
    const vendors = await prisma.vendor.findMany({
      where: { organizationId: org.id },
      orderBy: { vendorName: "asc" },
    });
    const requirements = await prisma.regulatoryRequirement.findMany({
      orderBy: { requirementCode: "asc" },
    });

    const result = runComplianceAssessment(org, assets, vendors, requirements);

    const assessment = await prisma.assessment.create({
      data: {
        organizationId: org.id,
        assessmentName: "Initial Baseline Readiness Assessment",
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

    await prisma.assessmentFinding.createMany({
      data: result.findings.map((f) => ({
        assessmentId: assessment.id,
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

    const persistedFindings = await prisma.assessmentFinding.findMany({
      where: { assessmentId: assessment.id },
      select: { id: true, dedupeKey: true },
    });
    const findingIdMap = new Map(persistedFindings.map((f) => [f.dedupeKey, f.id]));

    const remediations = buildRemediationsFromFindings(result.findings);
    const existingRems = await prisma.remediationAction.findMany({
      select: { dedupeKey: true },
    });
    const existingRemKeys = new Set(existingRems.map((r) => r.dedupeKey));
    const missingRems = remediations
      .map((rem, idx) => ({
        findingId: findingIdMap.get(rem.dedupeKey) ?? null,
        dedupeKey: rem.dedupeKey,
        actionDescription: rem.actionDescription,
        rationale: rem.rationale,
        assignedTo: rem.assignedTo,
        priority: rem.priority,
        dueDate: rem.dueDate,
        // Mark a couple realistic sample items In Progress so dashboard activity looks authentic
        status: idx === 1 || idx === 3 ? "In Progress" : "Open",
      }))
      .filter((r) => !existingRemKeys.has(r.dedupeKey));
    if (missingRems.length > 0) {
      await prisma.remediationAction.createMany({ data: missingRems });
    }

    console.log(
      `Seeded initial assessment: score=${result.complianceScore}/100, findings=${result.counts.total}, remediations=${remediations.length}`
    );
  }

  console.log("TrustGrid seed completed successfully.");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
