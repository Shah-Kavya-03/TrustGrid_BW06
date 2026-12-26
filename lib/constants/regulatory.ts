export interface RegulatorySeedItem {
  framework: string;
  requirementCode: string;
  title: string;
  description: string;
  legalReference: string;
  complianceCategory: string;
  expectedControl: string;
  evidenceRequired: string;
  riskLevel: "Low" | "Medium" | "High" | "Critical";
  officialSourceUrl: string;
  effectiveDate: string;
  applicability: string;
  mappingVerificationStatus: string;
  ruleKey: string;
}

const DEMO_MAPPING_NOTE =
  "Verified Reference — Demonstration Rule Mapping Requiring Legal Review";

/**
 * Regulatory Knowledge Base grounded in official MeitY / CERT-In publications:
 * - Digital Personal Data Protection Act, 2023 (MeitY / Official Gazette)
 * - Digital Personal Data Protection Rules, 2025 (G.S.R. 846(E), notified 13 Nov 2025; phased enforcement)
 * - CERT-In Directions No. 20(3)/2022-CERT-In dated 28 April 2022 (Section 70B(6), IT Act, 2000)
 *
 * NOTE: Automated rule checks in TrustGrid are demonstration mappings for readiness review
 * and do NOT constitute legal advice or regulatory certification.
 */
export const REGULATORY_REQUIREMENTS_SEED: RegulatorySeedItem[] = [
  // ---------------- DPDP Act, 2023 ----------------
  {
    framework: "DPDP Act, 2023",
    requirementCode: "DPDP-S4",
    title: "Lawful Purpose & Grounds for Processing",
    description:
      "Digital personal data may only be processed for a lawful purpose for which the Data Principal has given consent, or for specified legitimate uses recognized under the Act.",
    legalReference: "DPDP Act, 2023 — Section 4",
    complianceCategory: "Lawful Processing",
    expectedControl:
      "Documented processing purpose and valid legal ground (consent or legitimate use) recorded for every personal-data asset.",
    evidenceRequired: "Data inventory record with processing purpose and lawful basis status.",
    riskLevel: "High",
    officialSourceUrl: "https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-act-2023-gDoATo",
    effectiveDate: "Phased commencement per DPDP Rules, 2025 notification",
    applicability: "Applicable",
    mappingVerificationStatus: DEMO_MAPPING_NOTE,
    ruleKey: "dpdp_lawful_purpose",
  },
  {
    framework: "DPDP Act, 2023",
    requirementCode: "DPDP-S5",
    title: "Privacy Notice Accompanying Consent",
    description:
      "Every request for consent must be preceded or accompanied by a clear, accessible notice detailing the personal data collected, the purpose of processing, and how Data Principals can exercise rights and lodge grievances.",
    legalReference: "DPDP Act, 2023 — Section 5",
    complianceCategory: "Notice & Transparency",
    expectedControl:
      "Published privacy notice describing data categories, purposes, rights channels, and grievance contact details.",
    evidenceRequired: "Current privacy notice URL/copy and consent-flow notice acknowledgement.",
    riskLevel: "High",
    officialSourceUrl: "https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-act-2023-gDoATo",
    effectiveDate: "Phased (18 months under DPDP Rules, 2025)",
    applicability: "Applicable",
    mappingVerificationStatus: DEMO_MAPPING_NOTE,
    ruleKey: "dpdp_privacy_notice",
  },
  {
    framework: "DPDP Act, 2023",
    requirementCode: "DPDP-S6",
    title: "Free, Specific, Informed & Withdrawable Consent",
    description:
      "Where processing relies on consent, consent must be free, specific, informed, unconditional, and unambiguous with a clear affirmative action, and withdrawal must be as easy as giving consent.",
    legalReference: "DPDP Act, 2023 — Section 6",
    complianceCategory: "Consent Management",
    expectedControl:
      "Active consent capture recorded for consent-based assets; withdrawn or pending consent halted or remediated.",
    evidenceRequired: "Consent status register and withdrawal workflow records.",
    riskLevel: "High",
    officialSourceUrl: "https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-act-2023-gDoATo",
    effectiveDate: "Phased (18 months under DPDP Rules, 2025)",
    applicability: "Applicable",
    mappingVerificationStatus: DEMO_MAPPING_NOTE,
    ruleKey: "dpdp_consent_validity",
  },
  {
    framework: "DPDP Act, 2023",
    requirementCode: "DPDP-S8(2)",
    title: "Data Processor / Vendor Engagement Safeguards",
    description:
      "A Data Fiduciary may engage a Data Processor to process personal data only under a valid contract and remains responsible for ensuring compliance by the processor.",
    legalReference: "DPDP Act, 2023 — Section 8(2)",
    complianceCategory: "Vendor & Processor Governance",
    expectedControl:
      "Active signed contract/DPA and completed security assessment for every third-party processor handling personal data.",
    evidenceRequired: "Executed vendor contract/DPA and vendor security assessment record.",
    riskLevel: "High",
    officialSourceUrl: "https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-act-2023-gDoATo",
    effectiveDate: "Phased (18 months under DPDP Rules, 2025)",
    applicability: "Applicable",
    mappingVerificationStatus: DEMO_MAPPING_NOTE,
    ruleKey: "dpdp_vendor_contract",
  },
  {
    framework: "DPDP Act, 2023",
    requirementCode: "DPDP-S8(5)",
    title: "Reasonable Security Safeguards",
    description:
      "A Data Fiduciary must protect personal data in its possession or control by taking reasonable security safeguards to prevent personal data breaches.",
    legalReference: "DPDP Act, 2023 — Section 8(5)",
    complianceCategory: "Security Safeguards",
    expectedControl:
      "Encryption enabled, access controls enforced, and audit logging active for every personal-data asset.",
    evidenceRequired: "Asset security configuration state and verification evidence.",
    riskLevel: "Critical",
    officialSourceUrl: "https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-act-2023-gDoATo",
    effectiveDate: "Phased (18 months under DPDP Rules, 2025)",
    applicability: "Applicable",
    mappingVerificationStatus: DEMO_MAPPING_NOTE,
    ruleKey: "dpdp_security_safeguards",
  },
  {
    framework: "DPDP Act, 2023",
    requirementCode: "DPDP-S8(6)",
    title: "Personal Data Breach Notification Obligation",
    description:
      "In the event of a personal data breach, the Data Fiduciary must give notice of the breach to the Data Protection Board of India and each affected Data Principal in the prescribed form and manner.",
    legalReference: "DPDP Act, 2023 — Section 8(6)",
    complianceCategory: "Breach & Incident Response",
    expectedControl:
      "Documented breach notification SOP and active incident response plan covering regulatory and affected-user notifications.",
    evidenceRequired: "Approved breach notification SOP and incident escalation contacts.",
    riskLevel: "Critical",
    officialSourceUrl: "https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-act-2023-gDoATo",
    effectiveDate: "Phased (18 months under DPDP Rules, 2025)",
    applicability: "Applicable",
    mappingVerificationStatus: DEMO_MAPPING_NOTE,
    ruleKey: "dpdp_breach_notification",
  },
  {
    framework: "DPDP Act, 2023",
    requirementCode: "DPDP-S8(7)",
    title: "Data Retention Limitation & Erasure",
    description:
      "Personal data must be erased when consent is withdrawn or as soon as it is reasonable to assume that the specified purpose is no longer being served, unless retention is necessary for compliance with any law.",
    legalReference: "DPDP Act, 2023 — Section 8(7)",
    complianceCategory: "Retention & Erasure",
    expectedControl:
      "Defined, proportionate retention period (recommended demonstration review threshold <= 60 months unless legally mandated).",
    evidenceRequired: "Retention schedule per asset and erasure verification logs.",
    riskLevel: "Medium",
    officialSourceUrl: "https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-act-2023-gDoATo",
    effectiveDate: "Phased (18 months under DPDP Rules, 2025)",
    applicability: "Applicable",
    mappingVerificationStatus: DEMO_MAPPING_NOTE,
    ruleKey: "dpdp_retention_erasure",
  },
  {
    framework: "DPDP Act, 2023",
    requirementCode: "DPDP-S11-12",
    title: "Data Principal Rights (Access, Correction & Erasure)",
    description:
      "Data Principals have the right to obtain a summary of personal data processed, sharing identities (Section 11), and to request correction, completion, updating, or erasure (Section 12).",
    legalReference: "DPDP Act, 2023 — Sections 11 & 12",
    complianceCategory: "Data Principal Rights",
    expectedControl:
      "Documented personal-data fields, owners, and third-party sharing records enabling rights fulfillment and erasure.",
    evidenceRequired: "Up-to-date data inventory, owner assignment, and DSAR workflow evidence.",
    riskLevel: "Medium",
    officialSourceUrl: "https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-act-2023-gDoATo",
    effectiveDate: "Phased (18 months under DPDP Rules, 2025)",
    applicability: "Applicable",
    mappingVerificationStatus: DEMO_MAPPING_NOTE,
    ruleKey: "dpdp_principal_rights",
  },
  {
    framework: "DPDP Act, 2023",
    requirementCode: "DPDP-S13",
    title: "Grievance Redressal Mechanism",
    description:
      "A Data Fiduciary must provide a readily available means of grievance redressal for Data Principals regarding acts or omissions in data processing or exercising rights.",
    legalReference: "DPDP Act, 2023 — Sections 8(10) & 13",
    complianceCategory: "Grievance Redressal",
    expectedControl:
      "Active grievance portal/channel and published grievance officer contact information.",
    evidenceRequired: "Live grievance submission mechanism and contact details.",
    riskLevel: "Medium",
    officialSourceUrl: "https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-act-2023-gDoATo",
    effectiveDate: "Phased (18 months under DPDP Rules, 2025)",
    applicability: "Applicable",
    mappingVerificationStatus: DEMO_MAPPING_NOTE,
    ruleKey: "dpdp_grievance_redressal",
  },

  // ---------------- DPDP Rules, 2025 (G.S.R. 846(E)) ----------------
  {
    framework: "DPDP Rules, 2025",
    requirementCode: "DPDP-R6",
    title: "Security Safeguards: Encryption, Access Control & Logs",
    description:
      "Operationalizes reasonable security safeguards including encryption/obfuscation/masking, access controls, visibility logs retained to detect unauthorized access (generally 1 year per Rule 6), backups, and processor contract safeguards.",
    legalReference: "DPDP Rules, 2025 (G.S.R. 846(E)) — Rule 6",
    complianceCategory: "Security Safeguards",
    expectedControl:
      "Encryption, access controls, and logging enabled with target log retention >= 365 days for personal-data systems.",
    evidenceRequired: "Technical configuration evidence and log retention policy settings.",
    riskLevel: "Critical",
    officialSourceUrl: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2189937",
    effectiveDate: "18 months from 13 Nov 2025 notification (G.S.R. 846(E))",
    applicability: "Upcoming / Phased",
    mappingVerificationStatus: DEMO_MAPPING_NOTE,
    ruleKey: "dpdp_rules_r6_logs",
  },
  {
    framework: "DPDP Rules, 2025",
    requirementCode: "DPDP-R7",
    title: "Intimation of Personal Data Breach Procedures",
    description:
      "Details the manner and timelines for intimating affected Data Principals and the Data Protection Board of India about a personal data breach, including impact and mitigation measures.",
    legalReference: "DPDP Rules, 2025 (G.S.R. 846(E)) — Rule 7",
    complianceCategory: "Breach & Incident Response",
    expectedControl:
      "Documented breach intimation workflow aligned with Rule 7 notification stages and plain-language user templates.",
    evidenceRequired: "Breach notification SOP, templates, and board-reporting checklist.",
    riskLevel: "High",
    officialSourceUrl: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2189937",
    effectiveDate: "18 months from 13 Nov 2025 notification (G.S.R. 846(E))",
    applicability: "Upcoming / Phased",
    mappingVerificationStatus: DEMO_MAPPING_NOTE,
    ruleKey: "dpdp_rules_r7_breach",
  },
  {
    framework: "DPDP Rules, 2025",
    requirementCode: "DPDP-R9",
    title: "Published Contact Information for Data Inquiries",
    description:
      "Requires Data Fiduciaries to prominently publish business contact details of a DPO or designated person able to answer questions about processing of personal data.",
    legalReference: "DPDP Rules, 2025 (G.S.R. 846(E)) — Rule 9",
    complianceCategory: "Governance & Accountability",
    expectedControl: "Named DPO / designated contact and valid email published in organization profile.",
    evidenceRequired: "Published contact details on website/privacy notice and DPO assignment.",
    riskLevel: "Medium",
    officialSourceUrl: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2189937",
    effectiveDate: "18 months from 13 Nov 2025 notification (G.S.R. 846(E))",
    applicability: "Upcoming / Phased",
    mappingVerificationStatus: DEMO_MAPPING_NOTE,
    ruleKey: "dpdp_rules_r9_contact",
  },
  {
    framework: "DPDP Rules, 2025",
    requirementCode: "DPDP-R14",
    title: "Rights Request & Grievance Response SLA Readiness",
    description:
      "Establishes procedural expectations for Data Principals exercising rights and requires grievance redressal systems capable of timely response within prescribed limits.",
    legalReference: "DPDP Rules, 2025 (G.S.R. 846(E)) — Rule 14",
    complianceCategory: "Data Principal Rights",
    expectedControl:
      "Active grievance portal and published contact info with internal tracking readiness.",
    evidenceRequired: "Grievance mechanism configuration and SLA documentation.",
    riskLevel: "Medium",
    officialSourceUrl: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2189937",
    effectiveDate: "18 months from 13 Nov 2025 notification (G.S.R. 846(E))",
    applicability: "Upcoming / Phased",
    mappingVerificationStatus: DEMO_MAPPING_NOTE,
    ruleKey: "dpdp_rules_r14_rights_sla",
  },

  // ---------------- CERT-In Directions, 2022 ----------------
  {
    framework: "CERT-In Directions, 2022",
    requirementCode: "CERTIN-NTP",
    title: "ICT System Clock Synchronization (NPL/NIC NTP)",
    description:
      "All service providers, intermediaries, data centres, body corporate, and government organisations must enable NTP clock synchronization with NPL or NIC servers (or traceable accurate time sources).",
    legalReference: "No. 20(3)/2022-CERT-In — Direction (i)",
    complianceCategory: "Security Operations",
    expectedControl: "NTP synchronization to NPL/NIC configured across ICT infrastructure.",
    evidenceRequired: "NTP configuration attestation / sync status logs.",
    riskLevel: "Medium",
    officialSourceUrl: "https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf",
    effectiveDate: "27 June 2022 (60 days from 28 April 2022)",
    applicability: "Applicable",
    mappingVerificationStatus: DEMO_MAPPING_NOTE,
    ruleKey: "certin_ntp_sync",
  },
  {
    framework: "CERT-In Directions, 2022",
    requirementCode: "CERTIN-6HR",
    title: "Mandatory 6-Hour Cyber Incident Reporting",
    description:
      "Specified cyber security incidents (including data breaches, unauthorized access, ransomware, and identity theft) must be reported to CERT-In within 6 hours of noticing or being brought to notice.",
    legalReference: "No. 20(3)/2022-CERT-In — Direction (ii)",
    complianceCategory: "Incident Reporting",
    expectedControl:
      "Active incident response plan and designated CERT-In reporting point of contact capable of meeting the 6-hour window.",
    evidenceRequired: "Incident response plan, 6-hour runbook, and CERT-In PoC details.",
    riskLevel: "Critical",
    officialSourceUrl: "https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf",
    effectiveDate: "27 June 2022 (60 days from 28 April 2022)",
    applicability: "Applicable",
    mappingVerificationStatus: DEMO_MAPPING_NOTE,
    ruleKey: "certin_6hr_reporting",
  },
  {
    framework: "CERT-In Directions, 2022",
    requirementCode: "CERTIN-LOG",
    title: "180-Day Rolling ICT Log Retention in India",
    description:
      "ICT system logs must be securely enabled and maintained for a rolling period of 180 days within Indian jurisdiction and provided to CERT-In when reporting incidents or as directed.",
    legalReference: "No. 20(3)/2022-CERT-In — Direction (iv)",
    complianceCategory: "Logging & Forensics",
    expectedControl:
      "Logging enabled and log retention >= 180 days maintained on systems located/accessible within Indian jurisdiction.",
    evidenceRequired: "Logging configuration state and retention period >= 180 days.",
    riskLevel: "High",
    officialSourceUrl: "https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf",
    effectiveDate: "27 June 2022 (60 days from 28 April 2022)",
    applicability: "Applicable",
    mappingVerificationStatus: DEMO_MAPPING_NOTE,
    ruleKey: "certin_log_retention",
  },
  {
    framework: "CERT-In Directions, 2022",
    requirementCode: "CERTIN-POC",
    title: "Designated Point of Contact to CERT-In",
    description:
      "Organizations must designate a Point of Contact (PoC) to interface with CERT-In and furnish information in the prescribed format when requested.",
    legalReference: "No. 20(3)/2022-CERT-In — Direction (v)",
    complianceCategory: "Governance & Accountability",
    expectedControl: "Valid designated CERT-In PoC email recorded in organization settings.",
    evidenceRequired: "Designated PoC record and acknowledgment.",
    riskLevel: "Medium",
    officialSourceUrl: "https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf",
    effectiveDate: "27 June 2022 (60 days from 28 April 2022)",
    applicability: "Applicable",
    mappingVerificationStatus: DEMO_MAPPING_NOTE,
    ruleKey: "certin_poc",
  },
];

export const FRAMEWORKS = [
  "DPDP Act, 2023",
  "DPDP Rules, 2025",
  "CERT-In Directions, 2022",
] as const;

export const LEGAL_DISCLAIMER =
  "TrustGrid provides deterministic readiness assessments based on structured demonstration rule mappings derived from publicly available DPDP Act, 2023, DPDP Rules, 2025 (G.S.R. 846(E)), and CERT-In Directions, 2022 references. Thresholds (0–24 Low, 25–49 Medium, 50–74 High, 75–100 Critical) are platform-defined demonstration scores, not official regulatory ratings. This tool does not constitute legal advice or regulatory certification; consult qualified legal counsel for binding compliance determinations.";
