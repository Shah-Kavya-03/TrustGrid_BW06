"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ClipboardCheck, Play, Search } from "lucide-react";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Label,
  LoadingState,
  PageHeader,
  RiskBadge,
  Select,
  StatusBadge,
} from "@/components/ui/primitives";
import { Modal } from "@/components/ui/dialog";
import { formatDateTime } from "@/lib/utils";
import type { AssessmentFindingDTO, FrameworkScore } from "@/types";

interface AssessmentSummary {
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
  frameworkScores: FrameworkScore[];
}

export default function AssessmentsPage() {
  const [assessments, setAssessments] = useState<AssessmentSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [findings, setFindings] = useState<AssessmentFindingDTO[]>([]);
  const [activeAssessment, setActiveAssessment] = useState<AssessmentSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [running, setRunning] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [customName, setCustomName] = useState("");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [statusFilter, setStatusFilter] = useState("All");
  const [severityFilter, setSeverityFilter] = useState("All");
  const [frameworkFilter, setFrameworkFilter] = useState("All");
  const [search, setSearch] = useState("");

  const loadList = useCallback(async (preferId?: string) => {
    setLoading(true);
    try {
      const res = await fetch("/api/assessments", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load assessments.");
      const list: AssessmentSummary[] = json.assessments || [];
      setAssessments(list);
      const nextId = preferId || list[0]?.id || "";
      setSelectedId(nextId);
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to load assessments.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDetail = useCallback(async (id: string) => {
    if (!id) {
      setActiveAssessment(null);
      setFindings([]);
      return;
    }
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/assessments/${id}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load findings.");
      setActiveAssessment(json.assessment);
      setFindings(json.assessment.findings || []);
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to load assessment detail.",
      });
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    loadDetail(selectedId);
  }, [selectedId, loadDetail]);

  async function handleRunAssessment(e: React.FormEvent) {
    e.preventDefault();
    setRunning(true);
    setMessage(null);
    try {
      const res = await fetch("/api/assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assessmentName: customName.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to execute assessment.");
      setModalOpen(false);
      setCustomName("");
      setMessage({
        type: "success",
        text: `Assessment "${json.assessment.assessmentName}" completed — Score: ${json.assessment.complianceScore}/100 (${json.assessment.totalFindings} checks evaluated).`,
      });
      await loadList(json.assessment.id);
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Assessment execution failed.",
      });
    } finally {
      setRunning(false);
    }
  }

  const filteredFindings = findings.filter((f) => {
    if (statusFilter !== "All" && f.status !== statusFilter) return false;
    if (severityFilter !== "All" && f.severity !== severityFilter) return false;
    if (frameworkFilter !== "All" && f.requirement?.framework !== frameworkFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return [
        f.findingTitle,
        f.description,
        f.evidenceSummary,
        f.requirement?.requirementCode ?? "",
        f.recommendation,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Compliance Assessment Engine"
        description="Deterministic, reproducible rule evaluation linking live assets, vendors, and organization controls to DPDP & CERT-In requirements."
        actions={
          <Button onClick={() => setModalOpen(true)}>
            <Play className="h-4 w-4" /> Run New Assessment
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

      {loading ? (
        <LoadingState message="Loading assessment snapshots..." />
      ) : assessments.length === 0 ? (
        <EmptyState
          title="No compliance assessments yet"
          description="Execute the rule-based assessment engine to evaluate your personal-data inventory and vendor records."
          action={
            <Button onClick={() => setModalOpen(true)}>
              <ClipboardCheck className="h-4 w-4" /> Run First Assessment
            </Button>
          }
        />
      ) : (
        <>
          {/* Snapshot Selector & Summary */}
          <Card>
            <CardContent className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
              <div className="w-full md:max-w-md">
                <Label htmlFor="snapshot-select">Assessment Snapshot</Label>
                <Select
                  id="snapshot-select"
                  className="mt-1"
                  value={selectedId}
                  onChange={(e) => setSelectedId(e.target.value)}
                >
                  {assessments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.assessmentName} ({a.complianceScore}% · {formatDateTime(a.createdAt)})
                    </option>
                  ))}
                </Select>
              </div>
              {activeAssessment ? (
                <div className="flex flex-wrap items-center gap-3">
                  <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-center">
                    <span className="block text-[10px] font-semibold uppercase text-blue-700">
                      Overall Score
                    </span>
                    <span className="text-xl font-bold text-blue-900">
                      {activeAssessment.complianceScore}%
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                    <span className="text-emerald-700">
                      Compliant: <strong>{activeAssessment.compliantCount}</strong>
                    </span>
                    <span className="text-amber-700">
                      Partial: <strong>{activeAssessment.partialCount}</strong>
                    </span>
                    <span className="text-red-700">
                      Non-Compliant: <strong>{activeAssessment.nonCompliantCount}</strong>
                    </span>
                    <span className="text-sky-700">
                      Needs Review: <strong>{activeAssessment.needsReviewCount}</strong>
                    </span>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* Framework Score Cards */}
          {activeAssessment?.frameworkScores ? (
            <div className="grid gap-4 md:grid-cols-3">
              {activeAssessment.frameworkScores.map((fw) => (
                <Card key={fw.framework}>
                  <CardHeader className="pb-2">
                    <CardTitle>{fw.framework}</CardTitle>
                    <CardDescription>{fw.applicableCount} applicable checks</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-baseline justify-between">
                      <span className="text-2xl font-bold text-slate-900">{fw.score}%</span>
                      <span className="text-xs text-slate-500">
                        {fw.nonCompliantCount} gap(s) · {fw.partialCount} partial
                      </span>
                    </div>
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-blue-600"
                        style={{ width: `${fw.score}%` }}
                      />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : null}

          {/* Findings Filter Toolbar */}
          <Card>
            <CardContent className="grid gap-3 p-4 md:grid-cols-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Search findings or evidence..."
                  className="pl-9"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Select value={frameworkFilter} onChange={(e) => setFrameworkFilter(e.target.value)}>
                <option value="All">All Frameworks</option>
                <option value="DPDP Act, 2023">DPDP Act, 2023</option>
                <option value="DPDP Rules, 2025">DPDP Rules, 2025</option>
                <option value="CERT-In Directions, 2022">CERT-In Directions, 2022</option>
              </Select>
              <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="All">All Statuses</option>
                <option value="Non-Compliant">Non-Compliant</option>
                <option value="Partially Compliant">Partially Compliant</option>
                <option value="Needs Review">Needs Review</option>
                <option value="Compliant">Compliant</option>
                <option value="Not Applicable">Not Applicable</option>
              </Select>
              <Select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)}>
                <option value="All">All Severities</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </Select>
            </CardContent>
          </Card>

          {/* Findings Table */}
          <Card>
            <CardHeader>
              <CardTitle>Assessment Findings ({filteredFindings.length})</CardTitle>
              <CardDescription>
                Every status is derived deterministically from real database records — no random scores.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {loadingDetail ? (
                <LoadingState message="Loading findings..." />
              ) : filteredFindings.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No findings match the active filters.
                </div>
              ) : (
                <div className="tg-scroll overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Requirement</th>
                        <th className="px-4 py-3">Finding &amp; Evidence</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Severity</th>
                        <th className="px-4 py-3">Recommendation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredFindings.map((f) => (
                        <tr key={f.id} className="hover:bg-slate-50/70 align-top">
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className="font-mono text-xs font-semibold text-slate-900">
                              {f.requirement?.requirementCode}
                            </span>
                            <span className="block text-[11px] text-slate-500">
                              {f.requirement?.framework}
                            </span>
                            {f.asset?.assetName ? (
                              <Badge variant="info" className="mt-1">
                                Asset: {f.asset.assetName}
                              </Badge>
                            ) : f.vendor?.vendorName ? (
                              <Badge variant="neutral" className="mt-1">
                                Vendor: {f.vendor.vendorName}
                              </Badge>
                            ) : null}
                          </td>
                          <td className="max-w-sm px-4 py-3">
                            <p className="text-xs font-semibold text-slate-900">{f.findingTitle}</p>
                            <p className="mt-0.5 text-xs text-slate-600">{f.description}</p>
                            <p className="mt-1 font-mono text-[11px] text-slate-500">
                              {f.evidenceSummary}
                            </p>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <StatusBadge status={f.status} />
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <RiskBadge level={f.severity} score={f.riskScore} />
                          </td>
                          <td className="max-w-xs px-4 py-3 text-xs text-slate-700">
                            {f.recommendation}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Run Compliance Readiness Assessment"
        description="Evaluates current database records across DPDP Act 2023, DPDP Rules 2025, and CERT-In Directions 2022. Automatically creates/updates remediation actions while preserving existing user-managed statuses."
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleRunAssessment} className="space-y-4">
          <div>
            <Label htmlFor="assessmentName">Assessment Name (optional)</Label>
            <Input
              id="assessmentName"
              className="mt-1"
              placeholder="e.g., Post-Remediation Check — December 2026"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)} disabled={running}>
              Cancel
            </Button>
            <Button type="submit" disabled={running}>
              {running ? "Evaluating Rules..." : "Execute Assessment"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
