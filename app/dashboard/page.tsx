"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Building2,
  ClipboardCheck,
  Database,
  FileDown,
  Plus,
  RefreshCw,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import {
  AlertBanner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  LoadingState,
  PageHeader,
  RiskBadge,
  StatusBadge,
} from "@/components/ui/primitives";
import {
  FrameworkScoreChart,
  RiskDistributionChart,
} from "@/components/charts/DashboardCharts";
import { formatDateTime } from "@/lib/utils";
import type { DashboardData } from "@/types";

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [runningAssessment, setRunningAssessment] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Unable to load dashboard metrics.");
      }
      const json: DashboardData = await res.json();
      setData(json);
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to load dashboard.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function handleRunAssessment() {
    setRunningAssessment(true);
    setMessage(null);
    try {
      const res = await fetch("/api/assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Assessment run failed.");
      setMessage({
        type: "success",
        text: `Assessment completed — overall readiness score: ${json.assessment.complianceScore}/100.`,
      });
      await loadDashboard();
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Could not run assessment.",
      });
    } finally {
      setRunningAssessment(false);
    }
  }

  if (loading && !data) {
    return <LoadingState message="Calculating live compliance metrics from database..." />;
  }

  const totals = data?.totals ?? {
    assets: 0,
    vendors: 0,
    complianceScore: 0,
    criticalFindings: 0,
    highFindings: 0,
    mediumFindings: 0,
    lowFindings: 0,
    openRemediations: 0,
    inProgressRemediations: 0,
    openDriftEvents: 0,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Compliance Readiness Dashboard"
        description={`Live posture for ${data?.organizationName ?? "Apex Technologies Pvt. Ltd."} across DPDP Act 2023, DPDP Rules 2025, and CERT-In Directions 2022.`}
        actions={
          <>
            <Button variant="outline" onClick={loadDashboard} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Link href="/reports">
              <Button variant="outline">
                <FileDown className="h-4 w-4" />
                Export Report
              </Button>
            </Link>
            <Button onClick={handleRunAssessment} disabled={runningAssessment}>
              <ClipboardCheck className="h-4 w-4" />
              {runningAssessment ? "Evaluating..." : "Run Assessment"}
            </Button>
          </>
        }
      />

      {message ? (
        <AlertBanner
          type={message.type}
          message={message.text}
          onDismiss={() => setMessage(null)}
        />
      ) : null}

      {/* Primary KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Overall Compliance Score
              </span>
              <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
                <ShieldCheck className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-bold text-slate-900">{totals.complianceScore}%</span>
              <span className="text-xs text-slate-500">readiness</span>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all ${
                  totals.complianceScore >= 75
                    ? "bg-emerald-600"
                    : totals.complianceScore >= 50
                    ? "bg-amber-500"
                    : "bg-red-600"
                }`}
                style={{ width: `${Math.min(100, Math.max(0, totals.complianceScore))}%` }}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Personal Data Assets
              </span>
              <div className="rounded-lg bg-sky-50 p-2 text-sky-600">
                <Database className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-bold text-slate-900">{totals.assets}</span>
              <span className="text-xs text-slate-500">systems registered</span>
            </div>
            <Link
              href="/inventory"
              className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              Manage inventory <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Third-Party Vendors
              </span>
              <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
                <Building2 className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-bold text-slate-900">{totals.vendors}</span>
              <span className="text-xs text-slate-500">processors tracked</span>
            </div>
            <Link
              href="/vendors"
              className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              View vendor risk <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Open Remediations
              </span>
              <div className="rounded-lg bg-amber-50 p-2 text-amber-600">
                <Wrench className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-bold text-slate-900">
                {totals.openRemediations + totals.inProgressRemediations}
              </span>
              <span className="text-xs text-slate-500">
                ({totals.openRemediations} open · {totals.inProgressRemediations} in progress)
              </span>
            </div>
            <Link
              href="/remediation"
              className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              Track actions <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Findings Severity Mini Strip */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-5">
        <div className="rounded-lg border border-red-200 bg-red-50/70 px-4 py-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-red-700">
            <AlertOctagon className="h-3.5 w-3.5" /> Critical Findings
          </div>
          <p className="mt-1 text-2xl font-bold text-red-800">{totals.criticalFindings}</p>
        </div>
        <div className="rounded-lg border border-orange-200 bg-orange-50/70 px-4 py-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-orange-800">
            <AlertTriangle className="h-3.5 w-3.5" /> High Risk
          </div>
          <p className="mt-1 text-2xl font-bold text-orange-900">{totals.highFindings}</p>
        </div>
        <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3">
          <div className="text-xs font-medium text-amber-800">Medium Risk</div>
          <p className="mt-1 text-2xl font-bold text-amber-900">{totals.mediumFindings}</p>
        </div>
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3">
          <div className="text-xs font-medium text-emerald-700">Low / Compliant</div>
          <p className="mt-1 text-2xl font-bold text-emerald-800">{totals.lowFindings}</p>
        </div>
        <div className="rounded-lg border border-sky-200 bg-sky-50/70 px-4 py-3 col-span-2 md:col-span-1">
          <div className="flex items-center gap-1.5 text-xs font-medium text-sky-700">
            <Activity className="h-3.5 w-3.5" /> Open Drift Events
          </div>
          <p className="mt-1 text-2xl font-bold text-sky-900">{totals.openDriftEvents}</p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Compliance Status by Regulatory Framework</CardTitle>
            <CardDescription>
              Weighted score calculated from latest assessment snapshot (
              {data?.latestAssessment
                ? formatDateTime(data.latestAssessment.createdAt)
                : "No assessment run yet"}
              )
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FrameworkScoreChart data={data?.frameworkScores ?? []} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Findings Risk Distribution</CardTitle>
            <CardDescription>
              Platform-defined demonstration severity breakdown
            </CardDescription>
          </CardHeader>
          <CardContent>
            <RiskDistributionChart data={data?.riskDistribution ?? []} />
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions Bar */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Jump directly to core compliance operations</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2.5 pt-1">
          <Link href="/inventory">
            <Button variant="secondary" size="sm">
              <Plus className="h-3.5 w-3.5" /> Add Data Asset
            </Button>
          </Link>
          <Link href="/vendors">
            <Button variant="secondary" size="sm">
              <Plus className="h-3.5 w-3.5" /> Register Vendor
            </Button>
          </Link>
          <Link href="/drift">
            <Button variant="secondary" size="sm">
              <Activity className="h-3.5 w-3.5" /> Detect Configuration Drift
            </Button>
          </Link>
          <Link href="/regulations">
            <Button variant="secondary" size="sm">
              Browse Regulatory KB
            </Button>
          </Link>
          <Link href="/reports">
            <Button variant="secondary" size="sm">
              <FileDown className="h-3.5 w-3.5" /> Generate PDF / CSV
            </Button>
          </Link>
        </CardContent>
      </Card>

      {/* Recent Findings Table */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Priority Compliance Findings</CardTitle>
            <CardDescription>
              Top non-compliant, partially compliant, and review items from the latest assessment
            </CardDescription>
          </div>
          <Link
            href="/assessments"
            className="text-xs font-medium text-blue-600 hover:text-blue-700"
          >
            View all findings →
          </Link>
        </CardHeader>
        <CardContent>
          {!data?.recentFindings || data.recentFindings.length === 0 ? (
            <EmptyState
              title="No open compliance findings"
              description="Run an assessment to evaluate personal-data assets and vendors against DPDP & CERT-In requirements."
              action={
                <Button size="sm" onClick={handleRunAssessment} disabled={runningAssessment}>
                  Run Assessment
                </Button>
              }
            />
          ) : (
            <div className="tg-scroll overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5">Requirement</th>
                    <th className="px-3 py-2.5">Finding</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Severity</th>
                    <th className="px-3 py-2.5">Recommended Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentFindings.map((f) => (
                    <tr key={f.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span className="font-mono text-xs font-semibold text-slate-800">
                          {f.requirement?.requirementCode}
                        </span>
                        <span className="block text-[11px] text-slate-500">
                          {f.requirement?.framework}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <p className="text-xs font-medium text-slate-900">{f.findingTitle}</p>
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                          {f.evidenceSummary}
                        </p>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <StatusBadge status={f.status} />
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <RiskBadge level={f.severity} score={f.riskScore} />
                      </td>
                      <td className="max-w-xs px-3 py-3 text-xs text-slate-600">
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

      {/* Bottom Grid: Remediation Activity + Recent Configuration Changes */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Remediation Activity</CardTitle>
              <CardDescription>Corrective actions linked to assessment findings</CardDescription>
            </div>
            <Link
              href="/remediation"
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              Manage →
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {!data?.recentRemediations || data.recentRemediations.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">No remediation actions yet.</p>
            ) : (
              data.recentRemediations.map((rem) => (
                <div
                  key={rem.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/70 p-3"
                >
                  <div className="min-w-0">
                    <p className="line-clamp-1 text-xs font-medium text-slate-900">
                      {rem.actionDescription}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Owner: {rem.assignedTo}
                      {rem.finding?.requirement?.requirementCode
                        ? ` · ${rem.finding.requirement.requirementCode}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <RiskBadge level={rem.priority} />
                    <StatusBadge status={rem.status} />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Configuration Changes (Drift)</CardTitle>
              <CardDescription>Change-based / simulated safeguard drift events</CardDescription>
            </div>
            <Link
              href="/drift"
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              Inspect →
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {!data?.recentDriftEvents || data.recentDriftEvents.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No configuration drift events detected.
              </p>
            ) : (
              data.recentDriftEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/70 p-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-900">
                      {ev.assetName} — {ev.parameterName}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      {ev.previousValue} →{" "}
                      <span className="font-semibold text-red-700">{ev.currentValue}</span>
                      {" · "}
                      {formatDateTime(ev.detectedAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <RiskBadge level={ev.severity} />
                    <StatusBadge status={ev.status} />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
