import { getRiskLevelFromScore, parseJsonArray } from "@/lib/utils";
import type { RiskFactor, RiskScoreResult } from "@/types";

export interface AssetRiskInput {
  dataCategory: string;
  dataFields: string[] | string;
  estimatedRecords: number;
  thirdPartySharing: boolean;
  linkedVendorIds?: string[] | string;
  encryptionEnabled: boolean;
  accessControlEnabled: boolean;
  loggingEnabled: boolean;
  consentStatus: string;
  retentionMonths: number;
  logRetentionDays: number;
  storageLocation: string;
}

export interface VendorRiskInput {
  category: string;
  personalDataAccessed: string[] | string;
  processingLocation: string;
  contractStatus: string;
  securityAssessmentStatus: string;
  encryptionEnabled: boolean;
  accessControlEnabled: boolean;
}

const SENSITIVE_FIELD_KEYWORDS = [
  "bank",
  "salary",
  "pan",
  "aadhaar",
  "tax",
  "password",
  "health",
  "biometric",
  "card",
  "financial",
  "ssn",
  "account",
  "passport",
];

function computeSensitivityRaw(category: string, fields: string[]): { raw: number; reason: string } {
  const joined = `${category} ${fields.join(" ")}`.toLowerCase();
  const matched = SENSITIVE_FIELD_KEYWORDS.filter((kw) => joined.includes(kw));

  if (matched.length >= 2 || category.toLowerCase().includes("financial")) {
    return {
      raw: 95,
      reason: `High-sensitivity fields detected (${matched.slice(0, 4).join(", ") || category}).`,
    };
  }
  if (matched.length === 1 || category.toLowerCase().includes("hr") || category.toLowerCase().includes("identity")) {
    return {
      raw: 70,
      reason: `Elevated sensitivity personal data (${matched[0] || category}).`,
    };
  }
  if (fields.length >= 4 || category.toLowerCase().includes("support")) {
    return {
      raw: 50,
      reason: `Standard personal data across ${fields.length} collected fields.`,
    };
  }
  return {
    raw: 30,
    reason: `Limited personal data footprint (${fields.length} fields).`,
  };
}

/**
 * Transparent weighted risk scorer for Personal Data Assets (0–100).
 * Weights sum to 100%:
 *  - Data Sensitivity:             25%
 *  - Exposure & Volume:            20%
 *  - Security Control Gaps:        30%
 *  - Retention & Consent Posture:  15%
 *  - Vendor / Cross-Border Link:   10%
 */
export function calculateAssetRisk(
  asset: AssetRiskInput,
  vendorRiskMap?: Map<string, number>
): RiskScoreResult {
  const fields = Array.isArray(asset.dataFields)
    ? asset.dataFields
    : parseJsonArray<string>(asset.dataFields);
  const linkedVendors = Array.isArray(asset.linkedVendorIds)
    ? asset.linkedVendorIds
    : parseJsonArray<string>(asset.linkedVendorIds);

  // 1. Data Sensitivity (weight 25)
  const sensitivity = computeSensitivityRaw(asset.dataCategory, fields);

  // 2. Exposure & Volume (weight 20)
  let volumeRaw = 20;
  if (asset.estimatedRecords >= 100000) volumeRaw = 70;
  else if (asset.estimatedRecords >= 10000) volumeRaw = 50;
  else if (asset.estimatedRecords >= 1000) volumeRaw = 35;

  const sharingAdder = asset.thirdPartySharing ? 30 : 0;
  const exposureRaw = Math.min(100, volumeRaw + sharingAdder);
  const exposureReason = `${asset.estimatedRecords.toLocaleString("en-IN")} est. records${
    asset.thirdPartySharing ? " + shared with third parties" : ", internal processing only"
  }.`;

  // 3. Security Control Gaps (weight 30)
  const gapParts: string[] = [];
  let controlRaw = 0;
  if (!asset.encryptionEnabled) {
    controlRaw += 48;
    gapParts.push("encryption disabled");
  }
  if (!asset.accessControlEnabled) {
    controlRaw += 34;
    gapParts.push("access control disabled");
  }
  if (!asset.loggingEnabled) {
    controlRaw += 18;
    gapParts.push("logging disabled");
  } else if (asset.logRetentionDays < 180) {
    controlRaw += 10;
    gapParts.push(`log retention ${asset.logRetentionDays}d (<180d CERT-In baseline)`);
  }
  controlRaw = Math.min(100, controlRaw);
  const controlReason =
    gapParts.length === 0
      ? "Encryption, access control, and logging safeguards enabled."
      : `Control gaps: ${gapParts.join(", ")}.`;

  // 4. Retention & Consent Posture (weight 15)
  let governanceRaw = 0;
  const govReasons: string[] = [];
  if (asset.consentStatus === "Withdrawn") {
    governanceRaw += 70;
    govReasons.push("consent withdrawn (erasure review urgent)");
  } else if (asset.consentStatus === "Required - Pending") {
    governanceRaw += 55;
    govReasons.push("required consent pending");
  }
  if (asset.retentionMonths > 84) {
    governanceRaw += 35;
    govReasons.push(`long retention (${asset.retentionMonths} mo)`);
  } else if (asset.retentionMonths > 60) {
    governanceRaw += 20;
    govReasons.push(`extended retention (${asset.retentionMonths} mo)`);
  }
  governanceRaw = Math.min(100, governanceRaw);
  const govReason =
    govReasons.length === 0
      ? `Consent status (${asset.consentStatus}) and retention (${asset.retentionMonths} mo) within baseline.`
      : govReasons.join("; ");

  // 5. Vendor & Cross-Border Link (weight 10)
  let externalRaw = 0;
  const externalReasons: string[] = [];
  const locLower = asset.storageLocation.toLowerCase();
  const isOutsideIndia =
    !locLower.includes("india") &&
    !locLower.includes("mumbai") &&
    !locLower.includes("hyderabad") &&
    !locLower.includes("ap-south") &&
    !locLower.includes("chennai") &&
    !locLower.includes("bengaluru");

  if (isOutsideIndia) {
    externalRaw += 45;
    externalReasons.push(`storage location outside India (${asset.storageLocation})`);
  }
  if (linkedVendors.length > 0 && vendorRiskMap) {
    const highestVendorRisk = Math.max(
      ...linkedVendors.map((id) => vendorRiskMap.get(id) ?? 40)
    );
    externalRaw = Math.max(externalRaw, highestVendorRisk);
    externalReasons.push(
      `${linkedVendors.length} linked vendor(s), peak vendor risk ${highestVendorRisk}/100`
    );
  } else if (asset.thirdPartySharing) {
    externalRaw += 35;
    externalReasons.push("third-party sharing enabled");
  }
  externalRaw = Math.min(100, externalRaw);
  const externalReason =
    externalReasons.length === 0
      ? "India-hosted with no high-risk vendor linkage."
      : externalReasons.join("; ");

  const factors: RiskFactor[] = [
    {
      factor: "Data Sensitivity",
      weight: 25,
      rawScore: sensitivity.raw,
      weightedPoints: Math.round((sensitivity.raw * 25) / 100),
      status: sensitivity.raw >= 70 ? "Risk" : sensitivity.raw >= 50 ? "Warning" : "Pass",
      explanation: sensitivity.reason,
    },
    {
      factor: "Exposure & Volume",
      weight: 20,
      rawScore: exposureRaw,
      weightedPoints: Math.round((exposureRaw * 20) / 100),
      status: exposureRaw >= 65 ? "Risk" : exposureRaw >= 40 ? "Warning" : "Pass",
      explanation: exposureReason,
    },
    {
      factor: "Security Control Gaps",
      weight: 30,
      rawScore: controlRaw,
      weightedPoints: Math.round((controlRaw * 30) / 100),
      status: controlRaw >= 34 ? "Risk" : controlRaw > 0 ? "Warning" : "Pass",
      explanation: controlReason,
    },
    {
      factor: "Retention & Consent",
      weight: 15,
      rawScore: governanceRaw,
      weightedPoints: Math.round((governanceRaw * 15) / 100),
      status: governanceRaw >= 50 ? "Risk" : governanceRaw >= 20 ? "Warning" : "Pass",
      explanation: govReason,
    },
    {
      factor: "Vendor & Cross-Border",
      weight: 10,
      rawScore: externalRaw,
      weightedPoints: Math.round((externalRaw * 10) / 100),
      status: externalRaw >= 55 ? "Risk" : externalRaw >= 25 ? "Warning" : "Pass",
      explanation: externalReason,
    },
  ];

  const totalScore = Math.min(
    100,
    Math.max(
      0,
      Math.round(
        (sensitivity.raw * 25 +
          exposureRaw * 20 +
          controlRaw * 30 +
          governanceRaw * 15 +
          externalRaw * 10) /
          100
      )
    )
  );

  return {
    score: totalScore,
    level: getRiskLevelFromScore(totalScore),
    factors,
  };
}

/**
 * Transparent weighted risk scorer for Third-Party Vendors (0–100).
 * Weights sum to 100%:
 *  - Data Access Sensitivity:   25%
 *  - Security Controls Gap:     30%
 *  - Contract / DPA Posture:    20%
 *  - Security Assessment:       15%
 *  - Processing Location:       10%
 */
export function calculateVendorRisk(vendor: VendorRiskInput): RiskScoreResult {
  const accessed = Array.isArray(vendor.personalDataAccessed)
    ? vendor.personalDataAccessed
    : parseJsonArray<string>(vendor.personalDataAccessed);

  // 1. Data Access Sensitivity (weight 25)
  const sensitivity = computeSensitivityRaw(vendor.category, accessed);

  // 2. Security Controls Gap (weight 30)
  let controlRaw = 0;
  const controlGaps: string[] = [];
  if (!vendor.encryptionEnabled) {
    controlRaw += 55;
    controlGaps.push("encryption disabled");
  }
  if (!vendor.accessControlEnabled) {
    controlRaw += 45;
    controlGaps.push("access control disabled");
  }
  const controlReason =
    controlGaps.length === 0
      ? "Vendor encryption and access control verified."
      : `Vendor security gaps: ${controlGaps.join(", ")}.`;

  // 3. Contract / DPA Posture (weight 20)
  let contractRaw = 0;
  if (vendor.contractStatus === "Missing") contractRaw = 100;
  else if (vendor.contractStatus === "Expired") contractRaw = 90;
  else if (vendor.contractStatus === "Active - No DPA") contractRaw = 75;
  else if (vendor.contractStatus === "Renewal Due") contractRaw = 45;
  else contractRaw = 10;

  // 4. Security Assessment Status (weight 15)
  let assessmentRaw = 0;
  if (vendor.securityAssessmentStatus === "Failed") assessmentRaw = 100;
  else if (vendor.securityAssessmentStatus === "Pending") assessmentRaw = 70;
  else if (vendor.securityAssessmentStatus === "In Review") assessmentRaw = 40;
  else assessmentRaw = 5;

  // 5. Processing Location / Cross-Border (weight 10)
  const isIndia = vendor.processingLocation.toLowerCase().includes("india");
  const locationRaw = isIndia ? 15 : 80;

  const factors: RiskFactor[] = [
    {
      factor: "Data Access Sensitivity",
      weight: 25,
      rawScore: sensitivity.raw,
      weightedPoints: Math.round((sensitivity.raw * 25) / 100),
      status: sensitivity.raw >= 70 ? "Risk" : sensitivity.raw >= 50 ? "Warning" : "Pass",
      explanation: sensitivity.reason,
    },
    {
      factor: "Security Controls Gap",
      weight: 30,
      rawScore: controlRaw,
      weightedPoints: Math.round((controlRaw * 30) / 100),
      status: controlRaw >= 45 ? "Risk" : controlRaw > 0 ? "Warning" : "Pass",
      explanation: controlReason,
    },
    {
      factor: "Contract & DPA Posture",
      weight: 20,
      rawScore: contractRaw,
      weightedPoints: Math.round((contractRaw * 20) / 100),
      status: contractRaw >= 70 ? "Risk" : contractRaw >= 40 ? "Warning" : "Pass",
      explanation: `Contract status: ${vendor.contractStatus}.`,
    },
    {
      factor: "Security Assessment",
      weight: 15,
      rawScore: assessmentRaw,
      weightedPoints: Math.round((assessmentRaw * 15) / 100),
      status: assessmentRaw >= 70 ? "Risk" : assessmentRaw >= 35 ? "Warning" : "Pass",
      explanation: `Assessment status: ${vendor.securityAssessmentStatus}.`,
    },
    {
      factor: "Processing Location",
      weight: 10,
      rawScore: locationRaw,
      weightedPoints: Math.round((locationRaw * 10) / 100),
      status: isIndia ? "Pass" : "Warning",
      explanation: isIndia
        ? `Processed within India (${vendor.processingLocation}).`
        : `Cross-border processing (${vendor.processingLocation}) requires legal review.`,
    },
  ];

  const totalScore = Math.min(
    100,
    Math.max(
      0,
      Math.round(
        (sensitivity.raw * 25 +
          controlRaw * 30 +
          contractRaw * 20 +
          assessmentRaw * 15 +
          locationRaw * 10) /
          100
      )
    )
  );

  return {
    score: totalScore,
    level: getRiskLevelFromScore(totalScore),
    factors,
  };
}
