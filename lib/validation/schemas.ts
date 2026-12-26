import { z } from "zod";

export const DATA_CATEGORIES = [
  "Personal",
  "Sensitive Financial",
  "HR / Employee",
  "Customer Support",
  "Marketing & Analytics",
  "Procurement / Identity",
] as const;

export const CONSENT_STATUSES = [
  "Required - Active",
  "Required - Pending",
  "Not Required (Legitimate Use)",
  "Withdrawn",
] as const;

export const VENDOR_CONTRACT_STATUSES = [
  "Active - DPA Signed",
  "Active - No DPA",
  "Renewal Due",
  "Expired",
  "Missing",
] as const;

export const VENDOR_ASSESSMENT_STATUSES = [
  "Approved",
  "In Review",
  "Pending",
  "Failed",
] as const;

export const dataAssetSchema = z.object({
  assetName: z.string().trim().min(2, "Asset name must be at least 2 characters.").max(120),
  description: z.string().trim().min(5, "Description is required.").max(1000),
  department: z.string().trim().min(2, "Department is required.").max(80),
  dataCategory: z.string().trim().min(2, "Data category is required.").max(60),
  dataFields: z.array(z.string().trim().min(1)).min(1, "Specify at least one personal-data field."),
  processingPurpose: z.string().trim().min(3, "Processing purpose is required.").max(500),
  collectionMethod: z.string().trim().min(2).max(100).default("Web Form"),
  storageLocation: z.string().trim().min(2, "Storage location is required.").max(160),
  retentionPeriod: z.string().trim().min(2, "Retention period is required.").max(120),
  retentionMonths: z.coerce.number().int().min(1).max(360).default(36),
  logRetentionDays: z.coerce.number().int().min(0).max(3650).default(180),
  estimatedRecords: z.coerce.number().int().min(0).max(100000000).default(1000),
  dataOwner: z.string().trim().min(2, "Data owner is required.").max(100),
  thirdPartySharing: z.boolean().default(false),
  linkedVendorIds: z.array(z.string()).default([]),
  encryptionEnabled: z.boolean().default(true),
  accessControlEnabled: z.boolean().default(true),
  loggingEnabled: z.boolean().default(true),
  consentStatus: z.enum(CONSENT_STATUSES).default("Required - Active"),
  evidenceAvailable: z.boolean().default(true),
  expectedEncryption: z.boolean().optional(),
  expectedAccessControl: z.boolean().optional(),
  expectedLogging: z.boolean().optional(),
  expectedLogRetention: z.coerce.number().int().min(0).max(3650).optional(),
});

export const dataAssetUpdateSchema = dataAssetSchema.partial();

export const vendorSchema = z.object({
  vendorName: z.string().trim().min(2, "Vendor name must be at least 2 characters.").max(120),
  category: z.string().trim().min(2, "Category is required.").max(80),
  services: z.string().trim().min(3, "Services provided is required.").max(500),
  personalDataAccessed: z.array(z.string().trim().min(1)).min(1, "Specify at least one data field accessed."),
  dataSharingPurpose: z.string().trim().min(2, "Data-sharing purpose is required.").max(500),
  processingLocation: z.string().trim().min(2, "Processing location is required.").max(120),
  contractStatus: z.enum(VENDOR_CONTRACT_STATUSES).default("Active - DPA Signed"),
  securityAssessmentStatus: z.enum(VENDOR_ASSESSMENT_STATUSES).default("Pending"),
  encryptionEnabled: z.boolean().default(true),
  accessControlEnabled: z.boolean().default(true),
  lastAssessmentDate: z.string().optional().nullable(),
});

export const vendorUpdateSchema = vendorSchema.partial();

export const runAssessmentSchema = z.object({
  assessmentName: z.string().trim().min(3).max(120).optional(),
});

export const driftSimulateSchema = z.object({
  assetId: z.string().trim().min(1, "Select an asset."),
  parameter: z.enum([
    "encryptionEnabled",
    "accessControlEnabled",
    "loggingEnabled",
    "logRetentionDays",
  ]),
  newValue: z.union([z.boolean(), z.coerce.number().int().min(0).max(3650)]),
});

export const driftUpdateSchema = z.object({
  status: z.enum(["Open", "Acknowledged", "Resolved"]),
  restoreBaseline: z.boolean().optional(),
});

export const remediationCreateSchema = z.object({
  findingId: z.string().optional().nullable(),
  actionDescription: z.string().trim().min(5, "Action description is required.").max(800),
  rationale: z.string().trim().max(800).default(""),
  assignedTo: z.string().trim().min(2, "Assignee is required.").max(100),
  priority: z.enum(["Critical", "High", "Medium", "Low"]).default("Medium"),
  dueDate: z.string().optional().nullable(),
});

export const remediationUpdateSchema = z.object({
  status: z.enum(["Open", "In Progress", "Resolved"]).optional(),
  assignedTo: z.string().trim().min(2).max(100).optional(),
  priority: z.enum(["Critical", "High", "Medium", "Low"]).optional(),
  dueDate: z.string().optional().nullable(),
  actionDescription: z.string().trim().min(5).max(800).optional(),
});

export const organizationUpdateSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  industry: z.string().trim().min(2).max(120).optional(),
  country: z.string().trim().min(2).max(80).optional(),
  dpoName: z.string().trim().max(120).optional(),
  dpoEmail: z.string().trim().email("Enter a valid DPO email.").or(z.literal("")).optional(),
  grievanceOfficerContact: z.string().trim().max(240).optional(),
  certInPocEmail: z.string().trim().email("Enter a valid CERT-In PoC email.").or(z.literal("")).optional(),
  ntpSyncConfigured: z.boolean().optional(),
  incidentResponsePlan: z.boolean().optional(),
  privacyNoticePublished: z.boolean().optional(),
  breachNotificationSop: z.boolean().optional(),
  grievancePortalActive: z.boolean().optional(),
  ollamaBaseUrl: z.string().trim().max(200).optional(),
  ollamaModel: z.string().trim().max(80).optional(),
});
