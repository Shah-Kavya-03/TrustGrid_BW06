import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { DataAssetDTO, FrameworkScore, VendorDTO } from "@/types";

export interface ReportPayload {
  generatedAt: string;
  organization: {
    name: string;
    industry: string;
    country: string;
    dpoName: string;
    dpoEmail: string;
    grievanceOfficerContact: string;
    certInPocEmail: string;
  };
  assessment: {
    id: string;
    assessmentName: string;
    complianceScore: number;
    createdAt: string;
    totalFindings: number;
    compliantCount: number;
    partialCount: number;
    nonCompliantCount: number;
    needsReviewCount: number;
    notApplicableCount: number;
  } | null;
  frameworkScores: FrameworkScore[];
  assets: DataAssetDTO[];
  vendors: VendorDTO[];
  complianceGaps: Array<{
    requirementCode: string;
    framework: string;
    legalReference: string;
    target: string;
    findingTitle: string;
    status: string;
    severity: string;
    riskScore: number;
    recommendation: string;
  }>;
  criticalAndHighFindings: Array<{
    requirementCode: string;
    framework: string;
    findingTitle: string;
    description: string;
    severity: string;
    status: string;
    riskScore: number;
    recommendation: string;
  }>;
  driftEvents: Array<{
    assetName: string;
    parameterName: string;
    previousValue: string;
    currentValue: string;
    severity: string;
    status: string;
    source: string;
    recommendation: string;
    detectedAt: string;
  }>;
  remediations: Array<{
    actionDescription: string;
    rationale: string;
    assignedTo: string;
    priority: string;
    status: string;
    dueDate: string | null;
  }>;
  disclaimer: string;
}

function fmtDate(val: string | null | undefined): string {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function generateCompliancePdf(report: ReportPayload) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 18;

  const ensureSpace = (needed: number) => {
    if (y + needed > 275) {
      doc.addPage();
      y = 18;
    }
  };

  const sectionHeading = (num: number, title: string) => {
    ensureSpace(16);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(`${num}. ${title}`, 14, y);
    y += 2;
    doc.setDrawColor(203, 213, 225);
    doc.line(14, y, pageWidth - 14, y);
    y += 5;
  };

  const lastTableY = () => {
    const withAuto = doc as jsPDF & { lastAutoTable?: { finalY: number } };
    return withAuto.lastAutoTable ? withAuto.lastAutoTable.finalY + 8 : y + 8;
  };

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 34, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("TrustGrid — Compliance Readiness Report", 14, 15);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(148, 163, 184);
  doc.text("DPDP Act, 2023 · DPDP Rules, 2025 (G.S.R. 846(E)) · CERT-In Directions, 2022", 14, 22);
  doc.text(`Generated: ${fmtDate(report.generatedAt)}`, 14, 28);

  y = 44;

  // 1. Organization Details & 2. Assessment Date & 3. Overall Compliance Score
  sectionHeading(1, "Organization Details & Assessment Overview");
  autoTable(doc, {
    startY: y,
    theme: "grid",
    styles: { fontSize: 9, cellPadding: 2.5 },
    headStyles: { fillColor: [30, 41, 59] },
    head: [["Field", "Value"]],
    body: [
      ["Organization", report.organization.name],
      ["Industry / Jurisdiction", `${report.organization.industry} · ${report.organization.country}`],
      ["DPO / Designated Contact", `${report.organization.dpoName || "—"} (${report.organization.dpoEmail || "—"})`],
      ["Grievance Contact", report.organization.grievanceOfficerContact || "—"],
      ["CERT-In PoC", report.organization.certInPocEmail || "—"],
      ["Assessment Name", report.assessment?.assessmentName ?? "No assessment run yet"],
      ["Assessment Date", fmtDate(report.assessment?.createdAt)],
      ["Overall Compliance Score", `${report.assessment?.complianceScore ?? 0}%`],
    ],
  });
  y = lastTableY();

  // 4. Regulatory Framework Coverage
  sectionHeading(2, "Regulatory Framework Coverage");
  autoTable(doc, {
    startY: y,
    theme: "striped",
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [37, 99, 235] },
    head: [["Framework", "Score", "Applicable", "Compliant", "Partial", "Non-Compliant", "Review"]],
    body:
      report.frameworkScores.length > 0
        ? report.frameworkScores.map((f) => [
            f.framework,
            `${f.score}%`,
            f.applicableCount,
            f.compliantCount,
            f.partialCount,
            f.nonCompliantCount,
            f.needsReviewCount,
          ])
        : [["No framework data available", "—", "—", "—", "—", "—", "—"]],
  });
  y = lastTableY();

  // 5. Personal-Data Inventory Summary
  sectionHeading(3, "Personal-Data Inventory Summary");
  autoTable(doc, {
    startY: y,
    theme: "striped",
    styles: { fontSize: 8, cellPadding: 2.2 },
    headStyles: { fillColor: [30, 41, 59] },
    head: [["Asset Name", "Dept", "Category", "Enc / ACL / Log", "Consent", "Risk"]],
    body: report.assets.map((a) => [
      a.assetName,
      a.department,
      a.dataCategory,
      `${a.encryptionEnabled ? "On" : "Off"} / ${a.accessControlEnabled ? "On" : "Off"} / ${
        a.loggingEnabled ? `${a.logRetentionDays}d` : "Off"
      }`,
      a.consentStatus,
      `${a.riskLevel} (${a.riskScore})`,
    ]),
  });
  y = lastTableY();

  // 6. Vendor Risk Summary
  sectionHeading(4, "Third-Party Vendor Risk Summary");
  autoTable(doc, {
    startY: y,
    theme: "striped",
    styles: { fontSize: 8, cellPadding: 2.2 },
    headStyles: { fillColor: [30, 41, 59] },
    head: [["Vendor", "Category", "Location", "Contract Status", "Assessment", "Risk"]],
    body: report.vendors.map((v) => [
      v.vendorName,
      v.category,
      v.processingLocation,
      v.contractStatus,
      v.securityAssessmentStatus,
      `${v.riskLevel} (${v.riskScore})`,
    ]),
  });
  y = lastTableY();

  // 7. Compliance Gaps & 8. Critical/High Findings
  sectionHeading(5, "Critical & High-Risk Findings");
  autoTable(doc, {
    startY: y,
    theme: "striped",
    styles: { fontSize: 7.5, cellPadding: 2 },
    headStyles: { fillColor: [185, 28, 28] },
    head: [["Code", "Finding", "Severity", "Status", "Recommended Action"]],
    body:
      report.criticalAndHighFindings.length > 0
        ? report.criticalAndHighFindings.map((f) => [
            f.requirementCode,
            f.findingTitle,
            `${f.severity} (${f.riskScore})`,
            f.status,
            f.recommendation,
          ])
        : [["—", "No critical or high-risk findings recorded.", "—", "—", "—"]],
  });
  y = lastTableY();

  sectionHeading(6, "All Compliance Gaps");
  autoTable(doc, {
    startY: y,
    theme: "grid",
    styles: { fontSize: 7.5, cellPadding: 2 },
    headStyles: { fillColor: [30, 41, 59] },
    head: [["Code", "Framework", "Target", "Status", "Severity"]],
    body:
      report.complianceGaps.length > 0
        ? report.complianceGaps.map((g) => [
            g.requirementCode,
            g.framework,
            g.target,
            g.status,
            g.severity,
          ])
        : [["—", "No open compliance gaps.", "—", "—", "—"]],
  });
  y = lastTableY();

  // 9. Configuration Drift Findings
  sectionHeading(7, "Configuration Drift Findings (Change-Based / Simulated)");
  autoTable(doc, {
    startY: y,
    theme: "striped",
    styles: { fontSize: 7.5, cellPadding: 2 },
    headStyles: { fillColor: [2, 132, 199] },
    head: [["Asset", "Parameter", "Change", "Severity", "Status", "Detected"]],
    body:
      report.driftEvents.length > 0
        ? report.driftEvents.map((d) => [
            d.assetName,
            d.parameterName,
            `${d.previousValue} -> ${d.currentValue}`,
            d.severity,
            d.status,
            fmtDate(d.detectedAt),
          ])
        : [["—", "No drift events detected.", "—", "—", "—", "—"]],
  });
  y = lastTableY();

  // 10. Recommended Corrective Actions
  sectionHeading(8, "Remediation & Corrective Actions");
  autoTable(doc, {
    startY: y,
    theme: "striped",
    styles: { fontSize: 7.5, cellPadding: 2 },
    headStyles: { fillColor: [15, 118, 110] },
    head: [["Action", "Assigned To", "Priority", "Status", "Due Date"]],
    body:
      report.remediations.length > 0
        ? report.remediations.map((r) => [
            r.actionDescription,
            r.assignedTo,
            r.priority,
            r.status,
            fmtDate(r.dueDate),
          ])
        : [["No remediation actions recorded.", "—", "—", "—", "—"]],
  });
  y = lastTableY();

  // 11. Limitations & Legal Disclaimer
  sectionHeading(9, "Limitations & Legal Disclaimer");
  ensureSpace(26);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const disclaimerLines = doc.splitTextToSize(report.disclaimer, pageWidth - 28);
  doc.text(disclaimerLines, 14, y);
  y += disclaimerLines.length * 4 + 4;
  doc.text(
    "Note: Configuration drift results are generated through change-based / simulated baseline comparison inside the platform, not continuous live infrastructure scanning.",
    14,
    y,
    { maxWidth: pageWidth - 28 }
  );

  // Page footer numbering
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `TrustGrid Readiness Report · ${report.organization.name} · Synthetic/Demo Data · Page ${i} of ${pageCount}`,
      14,
      290
    );
  }

  const safeName = report.organization.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  doc.save(`trustgrid-compliance-report-${safeName}.pdf`);
}
