export type RiskLevel = "Low" | "Medium" | "High" | "Critical";

export type AssessmentStatus =
  | "Compliant"
  | "Partially Compliant"
  | "Non-Compliant"
  | "Not Applicable"
  | "Needs Review";

export type RemediationStatus = "Open" | "In Progress" | "Resolved";

export type DriftStatus = "Open" | "Acknowledged" | "Resolved";

export interface RiskFactor {
  factor: string;
  weight: number;
  rawScore: number; // 0..100 within factor
  weightedPoints: number; // rounded contribution to total 0..100
  status: "Pass" | "Warning" | "Risk";
  explanation: string;
}

export interface RiskScoreResult {
  score: number; // 0..100
  level: RiskLevel;
  factors: RiskFactor[];
}

export interface FrameworkScore {
  framework: string;
  score: number;
  applicableCount: number;
  compliantCount: number;
  partialCount: number;
  nonCompliantCount: number;
  needsReviewCount: number;
  notApplicableCount: number;
}

export interface DataAssetDTO {
  id: string;
  organizationId: string;
  assetName: string;
  description: string;
  department: string;
  dataCategory: string;
  dataFields: string[];
  processingPurpose: string;
  collectionMethod: string;
  storageLocation: string;
  retentionPeriod: string;
  retentionMonths: number;
  logRetentionDays: number;
  estimatedRecords: number;
  dataOwner: string;
  thirdPartySharing: boolean;
  linkedVendorIds: string[];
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
  riskLevel: RiskLevel;
  riskFactors: RiskFactor[];
  createdAt: string;
  updatedAt: string;
}

export interface VendorDTO {
  id: string;
  organizationId: string;
  vendorName: string;
  category: string;
  services: string;
  personalDataAccessed: string[];
  dataSharingPurpose: string;
  processingLocation: string;
  contractStatus: string;
  securityAssessmentStatus: string;
  encryptionEnabled: boolean;
  accessControlEnabled: boolean;
  lastAssessmentDate: string | null;
  riskScore: number;
  riskLevel: RiskLevel;
  riskFactors: RiskFactor[];
  createdAt: string;
  updatedAt: string;
}

export interface RegulatoryRequirementDTO {
  id: string;
  framework: string;
  requirementCode: string;
  title: string;
  description: string;
  legalReference: string;
  complianceCategory: string;
  expectedControl: string;
  evidenceRequired: string;
  riskLevel: RiskLevel;
  officialSourceUrl: string;
  effectiveDate: string;
  applicability: string;
  mappingVerificationStatus: string;
  ruleKey: string;
}

export interface AssessmentFindingDTO {
  id: string;
  assessmentId: string;
  requirementId: string;
  assetId: string | null;
  vendorId: string | null;
  findingTitle: string;
  description: string;
  evidenceSummary: string;
  status: AssessmentStatus;
  severity: RiskLevel;
  riskScore: number;
  recommendation: string;
  createdAt: string;
  requirement?: {
    requirementCode: string;
    framework: string;
    title: string;
    legalReference: string;
  };
  asset?: { assetName: string } | null;
  vendor?: { vendorName: string } | null;
}

export interface DriftEventDTO {
  id: string;
  assetId: string;
  assetName: string;
  parameterName: string;
  previousValue: string;
  currentValue: string;
  severity: RiskLevel;
  recommendation: string;
  source: string;
  status: DriftStatus;
  detectedAt: string;
  resolvedAt: string | null;
}

export interface RemediationActionDTO {
  id: string;
  findingId: string | null;
  actionDescription: string;
  rationale: string;
  assignedTo: string;
  priority: RiskLevel;
  dueDate: string | null;
  status: RemediationStatus;
  createdAt: string;
  updatedAt: string;
  finding?: {
    findingTitle: string;
    status: string;
    severity: string;
    requirement?: {
      requirementCode: string;
      framework: string;
    };
    asset?: { assetName: string } | null;
    vendor?: { vendorName: string } | null;
  } | null;
}

export interface OrganizationDTO {
  id: string;
  name: string;
  industry: string;
  country: string;
  dpoName: string;
  dpoEmail: string;
  grievanceOfficerContact: string;
  certInPocEmail: string;
  ntpSyncConfigured: boolean;
  incidentResponsePlan: boolean;
  privacyNoticePublished: boolean;
  breachNotificationSop: boolean;
  grievancePortalActive: boolean;
  ollamaBaseUrl: string;
  ollamaModel: string;
  updatedAt: string;
}

export interface DashboardData {
  organizationName: string;
  totals: {
    assets: number;
    vendors: number;
    complianceScore: number;
    criticalFindings: number;
    highFindings: number;
    mediumFindings: number;
    lowFindings: number;
    openRemediations: number;
    inProgressRemediations: number;
    openDriftEvents: number;
  };
  latestAssessment: {
    id: string;
    assessmentName: string;
    complianceScore: number;
    createdAt: string;
    compliantCount: number;
    partialCount: number;
    nonCompliantCount: number;
    needsReviewCount: number;
  } | null;
  frameworkScores: FrameworkScore[];
  riskDistribution: Array<{ name: string; count: number; color: string }>;
  recentFindings: AssessmentFindingDTO[];
  recentRemediations: RemediationActionDTO[];
  recentDriftEvents: DriftEventDTO[];
}
