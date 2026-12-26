import type { EvaluatedFinding } from "@/compliance-engine/assessment/assessmentEngine";
import type { FrameworkScore, RiskLevel } from "@/types";

export interface GeneratedRemediation {
  dedupeKey: string;
  actionDescription: string;
  rationale: string;
  assignedTo: string;
  priority: RiskLevel;
  dueDate: Date;
}

function addDays(base: Date, days: number): Date {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return next;
}

function dueDaysForPriority(priority: RiskLevel): number {
  switch (priority) {
    case "Critical":
      return 7;
    case "High":
      return 14;
    case "Medium":
      return 30;
    default:
      return 60;
  }
}

/**
 * Generates actionable remediation records from non-compliant, partially compliant,
 * and needs-review assessment findings with priority-based target completion dates.
 */
export function buildRemediationsFromFindings(
  findings: EvaluatedFinding[],
  baseDate = new Date()
): GeneratedRemediation[] {
  const remediations: GeneratedRemediation[] = [];

  for (const f of findings) {
    if (f.status === "Compliant" || f.status === "Not Applicable") continue;
    remediations.push({
      dedupeKey: f.dedupeKey,
      actionDescription: f.recommendation,
      rationale: `[${f.requirementCode} · ${f.status}] ${f.findingTitle}: ${f.description}`,
      assignedTo: f.defaultAssignee || "Compliance Team",
      priority: f.severity,
      dueDate: addDays(baseDate, dueDaysForPriority(f.severity)),
    });
  }

  return remediations;
}

/**
 * Deterministic rule-based executive summary (works 100% without AI / Ollama).
 */
export function buildDeterministicExecutiveSummary(params: {
  organizationName: string;
  complianceScore: number;
  frameworkScores: FrameworkScore[];
  assetCount: number;
  vendorCount: number;
  criticalFindings: number;
  highFindings: number;
  openDriftEvents: number;
  openRemediations: number;
  topIssues: string[];
}): string {
  const posture =
    params.complianceScore >= 80
      ? "Strong Readiness"
      : params.complianceScore >= 60
      ? "Moderate Readiness — Targeted Gaps Remaining"
      : params.complianceScore >= 40
      ? "Developing Readiness — Priority Controls Required"
      : "Elevated Exposure — Immediate Remediation Recommended";

  const fwLines = params.frameworkScores
    .map((fw) => `${fw.framework}: ${fw.score}% (${fw.nonCompliantCount} non-compliant, ${fw.partialCount} partial)`)
    .join("; ");

  const issuesBlock =
    params.topIssues.length > 0
      ? params.topIssues.slice(0, 4).map((item, idx) => `${idx + 1}. ${item}`).join("\n")
      : "No critical or high-risk open findings detected in the latest assessment.";

  return [
    `Executive Readiness Summary — ${params.organizationName}`,
    `Overall Readiness Score: ${params.complianceScore}/100 (${posture}).`,
    `Scope: ${params.assetCount} personal-data asset(s) and ${params.vendorCount} third-party vendor(s) evaluated across DPDP Act 2023, DPDP Rules 2025, and CERT-In Directions 2022.`,
    `Framework Coverage: ${fwLines || "No assessment completed yet."}`,
    `Risk & Drift Indicators: ${params.criticalFindings} critical finding(s), ${params.highFindings} high-risk finding(s), ${params.openDriftEvents} open configuration drift event(s), and ${params.openRemediations} open remediation action(s).`,
    `Priority Actions:\n${issuesBlock}`,
    `Disclaimer: Generated deterministically from current database records using demonstration rule mappings. Verify obligations with qualified legal counsel.`,
  ].join("\n\n");
}
