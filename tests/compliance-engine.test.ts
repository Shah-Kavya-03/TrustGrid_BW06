import test from "node:test";
import assert from "node:assert/strict";
import { calculateAssetRisk, calculateVendorRisk } from "../compliance-engine/risk/riskScorer";
import {
  detectBaselineDrift,
  detectConfigChangeDrift,
} from "../compliance-engine/drift/driftDetector";
import { runComplianceAssessment } from "../compliance-engine/assessment/assessmentEngine";
import { REGULATORY_REQUIREMENTS_SEED } from "../lib/constants/regulatory";
import { escapeCsvCell, getRiskLevelFromScore } from "../lib/utils";

test("Risk scoring thresholds classify 0-24 Low, 25-49 Medium, 50-74 High, 75-100 Critical", () => {
  assert.equal(getRiskLevelFromScore(0), "Low");
  assert.equal(getRiskLevelFromScore(24), "Low");
  assert.equal(getRiskLevelFromScore(25), "Medium");
  assert.equal(getRiskLevelFromScore(49), "Medium");
  assert.equal(getRiskLevelFromScore(50), "High");
  assert.equal(getRiskLevelFromScore(74), "High");
  assert.equal(getRiskLevelFromScore(75), "Critical");
  assert.equal(getRiskLevelFromScore(100), "Critical");
});

test("Asset risk scorer is deterministic and flags missing safeguards higher", () => {
  const secured = calculateAssetRisk({
    dataCategory: "HR / Employee",
    dataFields: ["Name", "Email", "Phone"],
    estimatedRecords: 500,
    thirdPartySharing: false,
    encryptionEnabled: true,
    accessControlEnabled: true,
    loggingEnabled: true,
    consentStatus: "Not Required (Legitimate Use)",
    retentionMonths: 24,
    logRetentionDays: 365,
    storageLocation: "AWS ap-south-1 (Mumbai, India)",
  });

  const exposed = calculateAssetRisk({
    dataCategory: "Sensitive Financial",
    dataFields: ["Name", "Salary", "Bank Details", "PAN"],
    estimatedRecords: 120000,
    thirdPartySharing: true,
    encryptionEnabled: false,
    accessControlEnabled: false,
    loggingEnabled: false,
    consentStatus: "Required - Pending",
    retentionMonths: 96,
    logRetentionDays: 15,
    storageLocation: "US-East Cloud",
  });

  assert.equal(secured.factors.length, 5);
  assert.equal(exposed.factors.length, 5);
  assert.ok(exposed.score > secured.score);
  assert.equal(exposed.level, "Critical");
  assert.deepEqual(
    calculateAssetRisk({
      dataCategory: "HR / Employee",
      dataFields: ["Name", "Email", "Phone"],
      estimatedRecords: 500,
      thirdPartySharing: false,
      encryptionEnabled: true,
      accessControlEnabled: true,
      loggingEnabled: true,
      consentStatus: "Not Required (Legitimate Use)",
      retentionMonths: 24,
      logRetentionDays: 365,
      storageLocation: "AWS ap-south-1 (Mumbai, India)",
    }),
    secured
  );
});

test("Vendor risk scorer penalizes missing DPA and disabled encryption", () => {
  const lowVendor = calculateVendorRisk({
    category: "Cloud Hosting Provider",
    personalDataAccessed: ["Name", "Email"],
    processingLocation: "India (Mumbai)",
    contractStatus: "Active - DPA Signed",
    securityAssessmentStatus: "Approved",
    encryptionEnabled: true,
    accessControlEnabled: true,
  });
  const highVendor = calculateVendorRisk({
    category: "Payroll Processing Vendor",
    personalDataAccessed: ["Name", "Salary", "Bank Details"],
    processingLocation: "Outside India (US)",
    contractStatus: "Active - No DPA",
    securityAssessmentStatus: "Pending",
    encryptionEnabled: false,
    accessControlEnabled: false,
  });
  assert.ok(highVendor.score > lowVendor.score);
  assert.ok(highVendor.score >= 70);
});

test("Drift detector identifies safeguard regressions accurately", () => {
  const baselineDrifts = detectBaselineDrift({
    id: "a1",
    assetName: "Customer Support Portal",
    encryptionEnabled: false,
    accessControlEnabled: true,
    loggingEnabled: false,
    logRetentionDays: 60,
    expectedEncryption: true,
    expectedAccessControl: true,
    expectedLogging: true,
    expectedLogRetention: 180,
  });
  assert.equal(baselineDrifts.length, 3);
  assert.equal(baselineDrifts[0].parameterName, "Encryption");
  assert.equal(baselineDrifts[0].severity, "Critical");

  const changeDrifts = detectConfigChangeDrift(
    "a1",
    "Payroll System",
    { encryptionEnabled: true, accessControlEnabled: true, loggingEnabled: true, logRetentionDays: 180 },
    { encryptionEnabled: false, accessControlEnabled: true, loggingEnabled: true, logRetentionDays: 90 }
  );
  assert.equal(changeDrifts.length, 2);
});

test("Compliance assessment engine produces reproducible results", () => {
  const org = {
    id: "org-1",
    name: "Apex Test Org",
    dpoName: "Priya Sharma",
    dpoEmail: "dpo@apex-tech.example",
    grievanceOfficerContact: "grievance@apex-tech.example",
    certInPocEmail: "certin@apex-tech.example",
    ntpSyncConfigured: true,
    incidentResponsePlan: true,
    privacyNoticePublished: true,
    breachNotificationSop: false,
    grievancePortalActive: true,
  };
  const assets = [
    {
      id: "ast-1",
      assetName: "Support Portal",
      department: "Ops",
      dataCategory: "Customer Support",
      dataFields: JSON.stringify(["Name", "Email"]),
      processingPurpose: "Customer ticketing",
      storageLocation: "India (Mumbai)",
      retentionPeriod: "24 months",
      retentionMonths: 24,
      logRetentionDays: 60,
      dataOwner: "Ops Lead",
      thirdPartySharing: false,
      encryptionEnabled: false,
      accessControlEnabled: true,
      loggingEnabled: false,
      consentStatus: "Required - Pending",
      evidenceAvailable: true,
      riskScore: 68,
    },
  ];
  const reqs = REGULATORY_REQUIREMENTS_SEED.map((r, i) => ({
    id: `req-${i}`,
    framework: r.framework,
    requirementCode: r.requirementCode,
    title: r.title,
    riskLevel: r.riskLevel,
    ruleKey: r.ruleKey,
  }));

  const run1 = runComplianceAssessment(org, assets, [], reqs);
  const run2 = runComplianceAssessment(org, assets, [], reqs);
  assert.deepEqual(run1, run2);
  assert.ok(run1.counts.nonCompliant > 0);
  assert.equal(run1.frameworkScores.length, 3);
});

test("CSV cell escaper neutralizes formula injection and escapes commas/quotes", () => {
  assert.equal(escapeCsvCell("=SUM(A1:A2)"), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('Hello, "World"'), '"Hello, ""World"""');
  assert.equal(escapeCsvCell("Plain text"), "Plain text");
});
