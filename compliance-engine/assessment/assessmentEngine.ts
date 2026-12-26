import { parseJsonArray } from "@/lib/utils";
import type { AssessmentStatus, FrameworkScore, RiskLevel } from "@/types";

export interface AssessmentOrgContext {
  id: string;
  name: string;
  dpoName: string;
  dpoEmail: string;
  grievanceOfficerContact: string;
  certInPocEmail: string;
  ntpSyncConfigured: boolean;
  incidentResponsePlan: boolean;
  privacyNoticePublished: boolean;
  breachNotificationSop: boolean;
  grievancePortalActive: boolean;
}

export interface AssessmentAssetContext {
  id: string;
  assetName: string;
  department: string;
  dataCategory: string;
  dataFields: string;
  processingPurpose: string;
  storageLocation: string;
  retentionPeriod: string;
  retentionMonths: number;
  logRetentionDays: number;
  dataOwner: string;
  thirdPartySharing: boolean;
  encryptionEnabled: boolean;
  accessControlEnabled: boolean;
  loggingEnabled: boolean;
  consentStatus: string;
  evidenceAvailable: boolean;
  riskScore: number;
}

export interface AssessmentVendorContext {
  id: string;
  vendorName: string;
  category: string;
  processingLocation: string;
  contractStatus: string;
  securityAssessmentStatus: string;
  encryptionEnabled: boolean;
  accessControlEnabled: boolean;
  riskScore: number;
}

export interface AssessmentRequirementContext {
  id: string;
  framework: string;
  requirementCode: string;
  title: string;
  riskLevel: string;
  ruleKey: string;
}

export interface EvaluatedFinding {
  requirementId: string;
  requirementCode: string;
  framework: string;
  assetId: string | null;
  vendorId: string | null;
  dedupeKey: string;
  findingTitle: string;
  description: string;
  evidenceSummary: string;
  status: AssessmentStatus;
  severity: RiskLevel;
  riskScore: number;
  recommendation: string;
  defaultAssignee: string;
}

export interface AssessmentEngineOutput {
  complianceScore: number;
  frameworkScores: FrameworkScore[];
  findings: EvaluatedFinding[];
  counts: {
    total: number;
    compliant: number;
    partial: number;
    nonCompliant: number;
    needsReview: number;
    notApplicable: number;
  };
}

const STATUS_WEIGHT: Record<AssessmentStatus, number | null> = {
  Compliant: 100,
  "Partially Compliant": 55,
  "Needs Review": 40,
  "Non-Compliant": 0,
  "Not Applicable": null,
};

function severityFor(base: string, status: AssessmentStatus, fallbackRisk = 50): RiskLevel {
  if (status === "Compliant" || status === "Not Applicable") return "Low";
  if (base === "Critical" && status === "Non-Compliant") return "Critical";
  if (fallbackRisk >= 75) return "Critical";
  if (base === "Critical" || base === "High" || fallbackRisk >= 50) return "High";
  return "Medium";
}

/**
 * Deterministic, reproducible, rule-based Compliance Assessment Engine.
 * Evaluates actual database records (organization posture, data assets, vendors)
 * against verified regulatory requirements. Same inputs ALWAYS produce identical outputs.
 */
export function runComplianceAssessment(
  org: AssessmentOrgContext,
  assets: AssessmentAssetContext[],
  vendors: AssessmentVendorContext[],
  requirements: AssessmentRequirementContext[]
): AssessmentEngineOutput {
  const findings: EvaluatedFinding[] = [];

  for (const req of requirements) {
    switch (req.ruleKey) {
      case "dpdp_lawful_purpose": {
        for (const asset of assets) {
          const hasPurpose = asset.processingPurpose.trim().length >= 5;
          const status: AssessmentStatus = !hasPurpose
            ? "Non-Compliant"
            : asset.evidenceAvailable
            ? "Compliant"
            : "Needs Review";
          findings.push({
            requirementId: req.id,
            requirementCode: req.requirementCode,
            framework: req.framework,
            assetId: asset.id,
            vendorId: null,
            dedupeKey: `${req.requirementCode}:asset:${asset.id}`,
            findingTitle: `${asset.assetName} — Lawful Purpose Verification`,
            description:
              status === "Compliant"
                ? `Processing purpose ("${asset.processingPurpose}") and evidence are recorded.`
                : status === "Needs Review"
                ? `Processing purpose is recorded but supporting evidence documentation is marked unavailable.`
                : `No clear processing purpose is documented for this personal-data asset.`,
            evidenceSummary: `Purpose: ${asset.processingPurpose || "Missing"} | Evidence: ${
              asset.evidenceAvailable ? "Available" : "Pending"
            }`,
            status,
            severity: severityFor(req.riskLevel, status, asset.riskScore),
            riskScore: status === "Compliant" ? 10 : status === "Needs Review" ? 45 : 75,
            recommendation:
              status === "Compliant"
                ? "Maintain annual review of processing purpose and legal basis."
                : "Document the lawful purpose and attach supporting basis documentation (consent or legitimate use).",
            defaultAssignee: asset.dataOwner,
          });
        }
        break;
      }

      case "dpdp_privacy_notice": {
        const hasNotice = org.privacyNoticePublished;
        const hasContact = Boolean(org.dpoEmail || org.grievanceOfficerContact);
        const status: AssessmentStatus =
          hasNotice && hasContact
            ? "Compliant"
            : hasNotice
            ? "Partially Compliant"
            : "Non-Compliant";
        findings.push({
          requirementId: req.id,
          requirementCode: req.requirementCode,
          framework: req.framework,
          assetId: null,
          vendorId: null,
          dedupeKey: `${req.requirementCode}:org:${org.id}`,
          findingTitle: "Organization Privacy Notice Readiness",
          description:
            status === "Compliant"
              ? "Privacy notice is published and DPO/grievance contact information is available."
              : status === "Partially Compliant"
              ? "Privacy notice is published, but DPO or grievance officer contact details are incomplete."
              : "Privacy notice is not marked published in organization settings.",
          evidenceSummary: `Notice Published: ${hasNotice ? "Yes" : "No"} | Contact Configured: ${
            hasContact ? "Yes" : "No"
          }`,
          status,
          severity: severityFor(req.riskLevel, status),
          riskScore: status === "Compliant" ? 10 : status === "Partially Compliant" ? 45 : 72,
          recommendation:
            status === "Compliant"
              ? "Keep privacy notice synchronized with inventory changes and language availability requirements."
              : "Publish an accessible Section 5 privacy notice including data categories, purposes, rights, and grievance contact details.",
          defaultAssignee: org.dpoName || "Data Protection Officer",
        });
        break;
      }

      case "dpdp_consent_validity": {
        for (const asset of assets) {
          let status: AssessmentStatus = "Compliant";
          let desc = "";
          let rec = "Maintain consent audit trail and verify withdrawal ease periodically.";
          if (asset.consentStatus === "Not Required (Legitimate Use)") {
            status = "Not Applicable";
            desc = "Processing categorized under legitimate use; explicit consent check marked N/A for review.";
            rec = "Periodically confirm legitimate-use classification with legal counsel.";
          } else if (asset.consentStatus === "Withdrawn") {
            status = "Non-Compliant";
            desc = "Consent is marked Withdrawn while asset remains active in personal-data inventory.";
            rec = "Cease processing immediately and initiate erasure workflow unless statutory retention applies.";
          } else if (asset.consentStatus === "Required - Pending") {
            status = "Partially Compliant";
            desc = "Consent is required for this asset but status is still pending verification/update.";
            rec = "Deploy compliant Section 6 affirmative consent capture and record verifiable consent logs.";
          } else {
            desc = "Active consent status recorded for this personal-data asset.";
          }
          findings.push({
            requirementId: req.id,
            requirementCode: req.requirementCode,
            framework: req.framework,
            assetId: asset.id,
            vendorId: null,
            dedupeKey: `${req.requirementCode}:asset:${asset.id}`,
            findingTitle: `${asset.assetName} — Consent Posture`,
            description: desc,
            evidenceSummary: `Consent Status: ${asset.consentStatus}`,
            status,
            severity: severityFor(req.riskLevel, status, asset.riskScore),
            riskScore:
              status === "Compliant" || status === "Not Applicable"
                ? 5
                : status === "Partially Compliant"
                ? 52
                : 82,
            recommendation: rec,
            defaultAssignee: asset.dataOwner,
          });
        }
        break;
      }

      case "dpdp_vendor_contract": {
        if (vendors.length === 0) {
          findings.push({
            requirementId: req.id,
            requirementCode: req.requirementCode,
            framework: req.framework,
            assetId: null,
            vendorId: null,
            dedupeKey: `${req.requirementCode}:org:${org.id}`,
            findingTitle: "Third-Party Processor Governance",
            description: "No third-party vendors registered yet.",
            evidenceSummary: "Vendors registered: 0",
            status: "Not Applicable",
            severity: "Low",
            riskScore: 0,
            recommendation: "Register processors whenever personal data is shared externally.",
            defaultAssignee: org.dpoName || "Procurement",
          });
        } else {
          for (const vendor of vendors) {
            const dpaOk = vendor.contractStatus === "Active - DPA Signed";
            const assessmentOk = vendor.securityAssessmentStatus === "Approved";
            const controlsOk = vendor.encryptionEnabled && vendor.accessControlEnabled;

            let status: AssessmentStatus = "Compliant";
            const issues: string[] = [];
            if (!dpaOk) issues.push(`contract status "${vendor.contractStatus}"`);
            if (!assessmentOk) issues.push(`security assessment "${vendor.securityAssessmentStatus}"`);
            if (!vendor.encryptionEnabled) issues.push("encryption disabled");
            if (!vendor.accessControlEnabled) issues.push("access control disabled");

            if (!dpaOk && !controlsOk) status = "Non-Compliant";
            else if (vendor.contractStatus === "Expired" || vendor.contractStatus === "Missing" || vendor.securityAssessmentStatus === "Failed") {
              status = "Non-Compliant";
            } else if (issues.length > 0) {
              status = "Partially Compliant";
            }

            findings.push({
              requirementId: req.id,
              requirementCode: req.requirementCode,
              framework: req.framework,
              assetId: null,
              vendorId: vendor.id,
              dedupeKey: `${req.requirementCode}:vendor:${vendor.id}`,
              findingTitle: `${vendor.vendorName} — Processor Safeguards & DPA`,
              description:
                issues.length === 0
                  ? "Signed DPA, approved security assessment, and required safeguards are in place."
                  : `Gaps identified for processor: ${issues.join(", ")}.`,
              evidenceSummary: `Contract: ${vendor.contractStatus} | Assessment: ${vendor.securityAssessmentStatus} | Encryption: ${
                vendor.encryptionEnabled ? "On" : "Off"
              } | Access Control: ${vendor.accessControlEnabled ? "On" : "Off"}`,
              status,
              severity: severityFor(req.riskLevel, status, vendor.riskScore),
              riskScore: vendor.riskScore,
              recommendation:
                issues.length === 0
                  ? "Schedule annual processor reassessment and DPA renewal tracking."
                  : `Remediate processor gaps: ${
                      !dpaOk ? "execute/renew DPDP-aligned Data Processing Addendum; " : ""
                    }${
                      !assessmentOk ? "complete security due-diligence review; " : ""
                    }${
                      !controlsOk ? "require vendor encryption and RBAC confirmation." : ""
                    }`.trim(),
              defaultAssignee: "Vendor Risk / Legal",
            });
          }
        }
        break;
      }

      case "dpdp_security_safeguards": {
        for (const asset of assets) {
          const gaps: string[] = [];
          if (!asset.encryptionEnabled) gaps.push("Encryption disabled");
          if (!asset.accessControlEnabled) gaps.push("Access control disabled");
          if (!asset.loggingEnabled) gaps.push("Logging disabled");

          let status: AssessmentStatus = "Compliant";
          if (!asset.encryptionEnabled || (!asset.accessControlEnabled && !asset.loggingEnabled)) {
            status = "Non-Compliant";
          } else if (gaps.length > 0) {
            status = "Partially Compliant";
          }

          findings.push({
            requirementId: req.id,
            requirementCode: req.requirementCode,
            framework: req.framework,
            assetId: asset.id,
            vendorId: null,
            dedupeKey: `${req.requirementCode}:asset:${asset.id}`,
            findingTitle: `${asset.assetName} — Security Safeguards`,
            description:
              gaps.length === 0
                ? "Encryption, access controls, and audit logging are all enabled."
                : `Required security safeguards are not adequately demonstrated: ${gaps.join(", ")}.`,
            evidenceSummary: `Encryption: ${asset.encryptionEnabled ? "Enabled" : "Disabled"} | Access Control: ${
              asset.accessControlEnabled ? "Enabled" : "Disabled"
            } | Logging: ${asset.loggingEnabled ? "Enabled" : "Disabled"}`,
            status,
            severity: severityFor(req.riskLevel, status, asset.riskScore),
            riskScore: gaps.length === 0 ? 12 : Math.max(asset.riskScore, status === "Non-Compliant" ? 78 : 56),
            recommendation:
              gaps.length === 0
                ? "Maintain safeguards and run periodic configuration baseline verification."
                : `Enable missing technical safeguards immediately: ${gaps.join(", ")}.`,
            defaultAssignee: asset.dataOwner,
          });
        }
        break;
      }

      case "dpdp_breach_notification":
      case "dpdp_rules_r7_breach": {
        const sop = org.breachNotificationSop;
        const irp = org.incidentResponsePlan;
        const status: AssessmentStatus =
          sop && irp ? "Compliant" : irp ? "Partially Compliant" : "Non-Compliant";
        findings.push({
          requirementId: req.id,
          requirementCode: req.requirementCode,
          framework: req.framework,
          assetId: null,
          vendorId: null,
          dedupeKey: `${req.requirementCode}:org:${org.id}`,
          findingTitle:
            req.ruleKey === "dpdp_rules_r7_breach"
              ? "Rule 7 Breach Intimation Workflow Readiness"
              : "Personal Data Breach Notification SOP",
          description:
            status === "Compliant"
              ? "Both incident response plan and breach notification SOP are marked active."
              : status === "Partially Compliant"
              ? "Incident response plan exists, but dedicated DPDP breach notification SOP (DPBI & affected user templates) is incomplete."
              : "Neither incident response plan nor breach notification SOP is marked active.",
          evidenceSummary: `Incident Plan: ${irp ? "Active" : "Missing"} | Breach SOP: ${
            sop ? "Active" : "Missing"
          }`,
          status,
          severity: severityFor(req.riskLevel, status),
          riskScore: status === "Compliant" ? 10 : status === "Partially Compliant" ? 60 : 88,
          recommendation:
            status === "Compliant"
              ? "Conduct semi-annual tabletop breach notification drills."
              : "Draft and approve a DPDP breach notification SOP covering DPBI intimation, plain-language user notices, and mitigation tracking.",
          defaultAssignee: org.dpoName || "Security Lead",
        });
        break;
      }

      case "dpdp_retention_erasure": {
        for (const asset of assets) {
          const status: AssessmentStatus =
            asset.retentionMonths <= 60
              ? "Compliant"
              : asset.retentionMonths <= 84
              ? "Needs Review"
              : "Non-Compliant";
          findings.push({
            requirementId: req.id,
            requirementCode: req.requirementCode,
            framework: req.framework,
            assetId: asset.id,
            vendorId: null,
            dedupeKey: `${req.requirementCode}:asset:${asset.id}`,
            findingTitle: `${asset.assetName} — Retention Period Review`,
            description:
              status === "Compliant"
                ? `Retention period (${asset.retentionPeriod}, ${asset.retentionMonths} mo) is within demonstration baseline.`
                : `Retention period (${asset.retentionPeriod}, ${asset.retentionMonths} mo) exceeds 60-month review threshold.`,
            evidenceSummary: `Retention: ${asset.retentionPeriod} (${asset.retentionMonths} months)`,
            status,
            severity: severityFor(req.riskLevel, status, status === "Compliant" ? 10 : 48),
            riskScore: status === "Compliant" ? 10 : status === "Needs Review" ? 42 : 68,
            recommendation:
              status === "Compliant"
                ? "Verify automated deletion schedules operate after purpose completion."
                : "Justify retention under applicable law or shorten retention window and implement erasure workflows.",
            defaultAssignee: asset.dataOwner,
          });
        }
        break;
      }

      case "dpdp_principal_rights": {
        for (const asset of assets) {
          const fields = parseJsonArray<string>(asset.dataFields);
          const ready = fields.length > 0 && asset.dataOwner.trim().length > 0 && asset.evidenceAvailable;
          const status: AssessmentStatus = ready ? "Compliant" : "Needs Review";
          findings.push({
            requirementId: req.id,
            requirementCode: req.requirementCode,
            framework: req.framework,
            assetId: asset.id,
            vendorId: null,
            dedupeKey: `${req.requirementCode}:asset:${asset.id}`,
            findingTitle: `${asset.assetName} — Rights Fulfillment Readiness`,
            description: ready
              ? `Data fields (${fields.length}), assigned owner (${asset.dataOwner}), and supporting evidence are cataloged for access/erasure requests.`
              : `Missing complete field mapping, owner, or evidence required to fulfill access/correction/erasure requests efficiently.`,
            evidenceSummary: `Fields: ${fields.length} | Owner: ${asset.dataOwner} | Evidence: ${
              asset.evidenceAvailable ? "Yes" : "No"
            }`,
            status,
            severity: severityFor(req.riskLevel, status, 38),
            riskScore: ready ? 10 : 40,
            recommendation: ready
              ? "Test end-to-end DSAR lookup and erasure response quarterly."
              : "Complete data-field inventory and attach evidence confirming correction/erasure procedures.",
            defaultAssignee: asset.dataOwner,
          });
        }
        break;
      }

      case "dpdp_grievance_redressal":
      case "dpdp_rules_r14_rights_sla": {
        const portal = org.grievancePortalActive;
        const contact = org.grievanceOfficerContact.trim().length > 0;
        const status: AssessmentStatus =
          portal && contact ? "Compliant" : portal || contact ? "Partially Compliant" : "Non-Compliant";
        findings.push({
          requirementId: req.id,
          requirementCode: req.requirementCode,
          framework: req.framework,
          assetId: null,
          vendorId: null,
          dedupeKey: `${req.requirementCode}:org:${org.id}`,
          findingTitle:
            req.ruleKey === "dpdp_rules_r14_rights_sla"
              ? "Rule 14 Rights & Grievance SLA Readiness"
              : "Grievance Redressal Channel Status",
          description:
            status === "Compliant"
              ? "Grievance portal and designated grievance contact details are configured."
              : "Grievance channel or officer contact details are incomplete.",
          evidenceSummary: `Portal Active: ${portal ? "Yes" : "No"} | Contact: ${
            contact ? org.grievanceOfficerContact : "Missing"
          }`,
          status,
          severity: severityFor(req.riskLevel, status),
          riskScore: status === "Compliant" ? 10 : status === "Partially Compliant" ? 45 : 70,
          recommendation:
            status === "Compliant"
              ? "Track turnaround times against Rule 14 statutory deadlines."
              : "Activate the grievance submission portal and publish officer contact details in Settings.",
          defaultAssignee: org.dpoName || "Grievance Officer",
        });
        break;
      }

      case "dpdp_rules_r9_contact": {
        const ok = org.dpoName.trim().length > 0 && org.dpoEmail.trim().length > 0;
        const status: AssessmentStatus = ok ? "Compliant" : "Non-Compliant";
        findings.push({
          requirementId: req.id,
          requirementCode: req.requirementCode,
          framework: req.framework,
          assetId: null,
          vendorId: null,
          dedupeKey: `${req.requirementCode}:org:${org.id}`,
          findingTitle: "Published DPO / Contact Person Details",
          description: ok
            ? `Designated contact configured: ${org.dpoName} (${org.dpoEmail}).`
            : "DPO or designated inquiry contact name/email is missing.",
          evidenceSummary: `DPO: ${org.dpoName || "Missing"} | Email: ${org.dpoEmail || "Missing"}`,
          status,
          severity: severityFor(req.riskLevel, status),
          riskScore: ok ? 10 : 55,
          recommendation: ok
            ? "Confirm contact information is prominently displayed on public privacy pages."
            : "Assign and publish DPO / designated contact person details in Organization Settings.",
          defaultAssignee: "Legal / Governance",
        });
        break;
      }

      case "dpdp_rules_r6_logs": {
        for (const asset of assets) {
          const allControls =
            asset.encryptionEnabled && asset.accessControlEnabled && asset.loggingEnabled;
          const status: AssessmentStatus =
            allControls && asset.logRetentionDays >= 365
              ? "Compliant"
              : allControls && asset.logRetentionDays >= 180
              ? "Partially Compliant"
              : "Non-Compliant";
          findings.push({
            requirementId: req.id,
            requirementCode: req.requirementCode,
            framework: req.framework,
            assetId: asset.id,
            vendorId: null,
            dedupeKey: `${req.requirementCode}:asset:${asset.id}`,
            findingTitle: `${asset.assetName} — Rule 6 Safeguards & 1-Yr Logs`,
            description:
              status === "Compliant"
                ? `Safeguards enabled and log retention (${asset.logRetentionDays} days) meets 1-year Rule 6 target.`
                : status === "Partially Compliant"
                ? `Core safeguards enabled, but log retention (${asset.logRetentionDays} days) is below the 365-day DPDP Rule 6 target.`
                : `Missing required security safeguards or insufficient log retention (${asset.logRetentionDays} days).`,
            evidenceSummary: `Enc: ${asset.encryptionEnabled ? "On" : "Off"} | ACL: ${
              asset.accessControlEnabled ? "On" : "Off"
            } | Log: ${asset.loggingEnabled ? "On" : "Off"} (${asset.logRetentionDays}d)`,
            status,
            severity: severityFor(req.riskLevel, status, status === "Partially Compliant" ? 45 : 75),
            riskScore: status === "Compliant" ? 10 : status === "Partially Compliant" ? 46 : 78,
            recommendation:
              status === "Compliant"
                ? "Maintain backup tests and periodic log-integrity audits."
                : "Enable encryption, access controls, and logging; plan upgrade to 365-day log retention before Rule 6 effective date.",
            defaultAssignee: asset.dataOwner,
          });
        }
        break;
      }

      case "certin_ntp_sync": {
        const status: AssessmentStatus = org.ntpSyncConfigured ? "Compliant" : "Non-Compliant";
        findings.push({
          requirementId: req.id,
          requirementCode: req.requirementCode,
          framework: req.framework,
          assetId: null,
          vendorId: null,
          dedupeKey: `${req.requirementCode}:org:${org.id}`,
          findingTitle: "ICT Clock Synchronization (NPL/NIC NTP)",
          description: org.ntpSyncConfigured
            ? "Organization confirms NTP clock synchronization to NPL/NIC is configured."
            : "NTP clock synchronization to NPL/NIC is not confirmed.",
          evidenceSummary: `NTP Sync Configured: ${org.ntpSyncConfigured ? "Yes" : "No"}`,
          status,
          severity: severityFor(req.riskLevel, status),
          riskScore: org.ntpSyncConfigured ? 8 : 58,
          recommendation: org.ntpSyncConfigured
            ? "Maintain automated monitoring of NTP drift alerts across servers."
            : "Configure ICT systems to sync clocks with NPL/NIC NTP servers and record evidence.",
          defaultAssignee: "IT Infrastructure",
        });
        break;
      }

      case "certin_6hr_reporting": {
        const irp = org.incidentResponsePlan;
        const poc = org.certInPocEmail.trim().length > 0;
        const status: AssessmentStatus =
          irp && poc ? "Compliant" : irp || poc ? "Partially Compliant" : "Non-Compliant";
        findings.push({
          requirementId: req.id,
          requirementCode: req.requirementCode,
          framework: req.framework,
          assetId: null,
          vendorId: null,
          dedupeKey: `${req.requirementCode}:org:${org.id}`,
          findingTitle: "6-Hour CERT-In Incident Reporting Readiness",
          description:
            status === "Compliant"
              ? "Incident response plan and designated CERT-In PoC are configured to support 6-hour reporting."
              : "Missing incident response plan or CERT-In PoC required for 6-hour mandatory reporting.",
          evidenceSummary: `IRP: ${irp ? "Active" : "Missing"} | CERT-In PoC: ${
            poc ? org.certInPocEmail : "Missing"
          }`,
          status,
          severity: severityFor(req.riskLevel, status),
          riskScore: status === "Compliant" ? 10 : status === "Partially Compliant" ? 58 : 88,
          recommendation:
            status === "Compliant"
              ? "Test 6-hour escalation playbook semi-annually."
              : "Establish a 6-hour incident triage playbook and register CERT-In PoC email in Settings.",
          defaultAssignee: "Security Lead",
        });
        break;
      }

      case "certin_log_retention": {
        for (const asset of assets) {
          const locLower = asset.storageLocation.toLowerCase();
          const inIndia =
            locLower.includes("india") ||
            locLower.includes("mumbai") ||
            locLower.includes("hyderabad") ||
            locLower.includes("ap-south") ||
            locLower.includes("chennai") ||
            locLower.includes("bengaluru");
          const logsOk = asset.loggingEnabled && asset.logRetentionDays >= 180;

          let status: AssessmentStatus = "Compliant";
          if (!asset.loggingEnabled || asset.logRetentionDays < 180) status = "Non-Compliant";
          else if (!inIndia) status = "Needs Review";

          findings.push({
            requirementId: req.id,
            requirementCode: req.requirementCode,
            framework: req.framework,
            assetId: asset.id,
            vendorId: null,
            dedupeKey: `${req.requirementCode}:asset:${asset.id}`,
            findingTitle: `${asset.assetName} — 180-Day CERT-In Log Retention`,
            description:
              status === "Compliant"
                ? `Logging enabled with ${asset.logRetentionDays}-day retention in Indian jurisdiction (${asset.storageLocation}).`
                : status === "Needs Review"
                ? `Logging retention (${asset.logRetentionDays}d) meets 180 days, but storage location (${asset.storageLocation}) requires verification for Indian-jurisdiction availability.`
                : `Logging is ${asset.loggingEnabled ? "enabled" : "disabled"} with ${asset.logRetentionDays}-day retention (<180 days required).`,
            evidenceSummary: `Logging: ${asset.loggingEnabled ? "On" : "Off"} | Retention: ${
              asset.logRetentionDays
            }d | Location: ${asset.storageLocation}`,
            status,
            severity: severityFor(req.riskLevel, status, logsOk ? 35 : 74),
            riskScore: status === "Compliant" ? 10 : status === "Needs Review" ? 42 : 76,
            recommendation:
              status === "Compliant"
                ? "Verify log export integrity quarterly."
                : status === "Needs Review"
                ? "Confirm rolling 180-day log copies are securely retained and accessible within Indian jurisdiction."
                : "Enable audit logging and configure rolling retention of at least 180 days.",
            defaultAssignee: asset.dataOwner,
          });
        }
        break;
      }

      case "certin_poc": {
        const poc = org.certInPocEmail.trim().length > 0;
        const status: AssessmentStatus = poc ? "Compliant" : "Non-Compliant";
        findings.push({
          requirementId: req.id,
          requirementCode: req.requirementCode,
          framework: req.framework,
          assetId: null,
          vendorId: null,
          dedupeKey: `${req.requirementCode}:org:${org.id}`,
          findingTitle: "CERT-In Designated Point of Contact",
          description: poc
            ? `CERT-In PoC email configured: ${org.certInPocEmail}.`
            : "No designated CERT-In PoC email is configured.",
          evidenceSummary: `PoC Email: ${poc ? org.certInPocEmail : "Missing"}`,
          status,
          severity: severityFor(req.riskLevel, status),
          riskScore: poc ? 8 : 55,
          recommendation: poc
            ? "Keep PoC contact details updated whenever security leadership changes."
            : "Designate a Point of Contact for CERT-In coordination and record details in Settings.",
          defaultAssignee: "Security Lead",
        });
        break;
      }

      default:
        break;
    }
  }

  // Compute per-framework scores
  const fwMap = new Map<string, FrameworkScore>();
  let totalWeighted = 0;
  let totalApplicable = 0;

  let compliant = 0;
  let partial = 0;
  let nonCompliant = 0;
  let needsReview = 0;
  let notApplicable = 0;

  for (const f of findings) {
    if (!fwMap.has(f.framework)) {
      fwMap.set(f.framework, {
        framework: f.framework,
        score: 0,
        applicableCount: 0,
        compliantCount: 0,
        partialCount: 0,
        nonCompliantCount: 0,
        needsReviewCount: 0,
        notApplicableCount: 0,
      });
    }
    const bucket = fwMap.get(f.framework)!;

    if (f.status === "Compliant") {
      compliant++;
      bucket.compliantCount++;
    } else if (f.status === "Partially Compliant") {
      partial++;
      bucket.partialCount++;
    } else if (f.status === "Non-Compliant") {
      nonCompliant++;
      bucket.nonCompliantCount++;
    } else if (f.status === "Needs Review") {
      needsReview++;
      bucket.needsReviewCount++;
    } else {
      notApplicable++;
      bucket.notApplicableCount++;
    }

    const w = STATUS_WEIGHT[f.status];
    if (w !== null) {
      totalWeighted += w;
      totalApplicable++;
      bucket.applicableCount++;
      bucket.score += w;
    }
  }

  const frameworkScores: FrameworkScore[] = Array.from(fwMap.values()).map((b) => ({
    ...b,
    score: b.applicableCount > 0 ? Math.round(b.score / b.applicableCount) : 100,
  }));

  const complianceScore =
    totalApplicable > 0 ? Math.round(totalWeighted / totalApplicable) : 0;

  return {
    complianceScore,
    frameworkScores,
    findings,
    counts: {
      total: findings.length,
      compliant,
      partial,
      nonCompliant,
      needsReview,
      notApplicable,
    },
  };
}
