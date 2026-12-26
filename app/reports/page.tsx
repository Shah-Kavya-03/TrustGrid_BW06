"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, FileSpreadsheet, FileText, Sparkles } from "lucide-react";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  LoadingState,
  PageHeader,
  RiskBadge,
  StatusBadge,
} from "@/components/ui/primitives";
import { generateCompliancePdf, type ReportPayload } from "@/lib/reports/pdfGenerator";
import { formatDate } from "@/lib/utils";

export default function ReportsPage() {
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [summaryData, setSummaryData] = useState<{ source: string; summary: string } | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/reports/data", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load report preview.");
      setReport(json);
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Could not load report data.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  async function handleDownloadPdf() {
    if (!report) return;
    setGeneratingPdf(true);
    setMessage(null);
    try {
      generateCompliancePdf(report);
      setMessage({ type: "success", text: "Compliance Readiness PDF report downloaded." });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "PDF generation failed.",
      });
    } finally {
      setGeneratingPdf(false);
    }
  }

  async function handleGenerateSummary() {
    setAiLoading(true);
    setMessage(null);
    try {
      const res = await fetch("/api/ai/summary", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Summary generation failed.");
      setSummaryData(json);
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to generate summary.",
      });
    } finally {
      setAiLoading(false);
    }
  }

  if (loading || !report) {
    return <LoadingState message="Assembling live compliance report preview..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Compliance Reports & Exports"
        description="Generate structured PDF readiness reports and CSV data exports directly from live database records."
        actions={
          <Button onClick={handleDownloadPdf} disabled={generatingPdf}>
            <Download className="h-4 w-4" />
            {generatingPdf ? "Generating PDF..." : "Download PDF Report"}
          </Button>
        }
      />

      {message ? (
        <AlertBanner
          type={message.type}
          message={message.text}
          onDismiss={() => setMessage(null)}
        />
      ) : null}

      {/* Export Actions Row */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-blue-600" />
              Structured PDF Readiness Report
            </CardTitle>
            <CardDescription>
              Includes all 11 required sections: organization details, assessment score, framework coverage, inventory, vendors, gaps, critical/high findings, drift events, remediation actions, and legal disclaimer.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button onClick={handleDownloadPdf} disabled={generatingPdf}>
              <Download className="h-4 w-4" /> Download PDF
            </Button>
            <Button variant="outline" onClick={handleGenerateSummary} disabled={aiLoading}>
              <Sparkles className="h-4 w-4" />
              {aiLoading ? "Summarizing..." : "Executive Summary (Ollama / Rules)"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              CSV Data Exports
            </CardTitle>
            <CardDescription>
              Formula-safe RFC 4180 CSV downloads generated directly from current database records.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2">
            <a
              href="/api/exports/assets"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Inventory CSV
            </a>
            <a
              href="/api/exports/vendors"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Vendors CSV
            </a>
            <a
              href="/api/exports/findings"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Findings CSV
            </a>
            <a
              href="/api/exports/remediation"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Remediation CSV
            </a>
          </CardContent>
        </Card>
      </div>

      {/* Optional Executive Summary */}
      {summaryData ? (
        <Card className="border-sky-200 bg-sky-50/40">
          <CardHeader className="flex-row items-center justify-between pb-2">
            <CardTitle>Executive Readiness Summary</CardTitle>
            <Badge variant="info">{summaryData.source}</Badge>
          </CardHeader>
          <CardContent>
            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-800">
              {summaryData.summary}
            </pre>
          </CardContent>
        </Card>
      ) : null}

      {/* Live Report Preview */}
      <Card>
        <CardHeader className="border-b border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">
                Report Preview — {report.organization.name}
              </CardTitle>
              <CardDescription>
                {report.assessment
                  ? `${report.assessment.assessmentName} · Assessed ${formatDate(report.assessment.createdAt)}`
                  : "No assessment snapshot found"}
              </CardDescription>
            </div>
            <div className="rounded-lg bg-slate-900 px-4 py-2 text-center text-white">
              <span className="block text-[10px] uppercase text-slate-300">Readiness Score</span>
              <span className="text-xl font-bold">{report.assessment?.complianceScore ?? 0}%</span>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6 pt-5">
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <span className="text-[11px] text-slate-500">Data Assets</span>
              <p className="text-xl font-bold text-slate-900">{report.assets.length}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <span className="text-[11px] text-slate-500">Vendors</span>
              <p className="text-xl font-bold text-slate-900">{report.vendors.length}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <span className="text-[11px] text-slate-500">Compliance Gaps</span>
              <p className="text-xl font-bold text-red-700">{report.complianceGaps.length}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <span className="text-[11px] text-slate-500">Drift Events</span>
              <p className="text-xl font-bold text-sky-700">{report.driftEvents.length}</p>
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
              Framework Coverage
            </h3>
            <div className="grid gap-3 md:grid-cols-3">
              {report.frameworkScores.map((fw) => (
                <div key={fw.framework} className="rounded-lg border border-slate-200 p-3 text-xs">
                  <div className="flex items-center justify-between font-semibold text-slate-900">
                    <span>{fw.framework}</span>
                    <span>{fw.score}%</span>
                  </div>
                  <p className="mt-1 text-slate-500">
                    {fw.compliantCount} compliant · {fw.partialCount} partial ·{" "}
                    {fw.nonCompliantCount} non-compliant
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
              Critical &amp; High-Risk Findings ({report.criticalAndHighFindings.length})
            </h3>
            <div className="tg-scroll overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Code</th>
                    <th className="px-3 py-2">Finding</th>
                    <th className="px-3 py-2">Severity</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.criticalAndHighFindings.slice(0, 8).map((f, idx) => (
                    <tr key={`${f.requirementCode}-${idx}`}>
                      <td className="px-3 py-2 font-mono font-semibold">{f.requirementCode}</td>
                      <td className="px-3 py-2">{f.findingTitle}</td>
                      <td className="px-3 py-2">
                        <RiskBadge level={f.severity} score={f.riskScore} />
                      </td>
                      <td className="px-3 py-2">
                        <StatusBadge status={f.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <AlertBanner type="info" message={report.disclaimer} />
        </CardContent>
      </Card>
    </div>
  );
}
