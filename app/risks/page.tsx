"use client";

import React, { useEffect, useState } from "react";
import {
  AlertBanner,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  LoadingState,
  PageHeader,
  RiskBadge,
} from "@/components/ui/primitives";
import { EntityRiskComparisonChart } from "@/components/charts/DashboardCharts";
import type { DataAssetDTO, VendorDTO } from "@/types";

interface RiskPayload {
  assets: DataAssetDTO[];
  vendors: VendorDTO[];
  summary: {
    avgAssetRisk: number;
    avgVendorRisk: number;
    criticalCount: number;
    highCount: number;
    mediumCount: number;
    lowCount: number;
  };
}

export default function RisksPage() {
  const [data, setData] = useState<RiskPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/risks", { cache: "no-store" });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load risk analysis.");
        setData(json);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load risk scores.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return <LoadingState message="Calculating weighted risk factor breakdowns..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Risk Analysis & Explainable Scoring"
        description="Transparent 0–100 weighted risk scores for personal-data assets and third-party vendors with factor-level justification."
      />

      <AlertBanner
        type="info"
        message="Demonstration Risk Thresholds (Platform-Defined, Not Official Regulatory Ratings): 0–24 Low · 25–49 Medium · 50–74 High · 75–100 Critical."
      />

      {error ? <AlertBanner type="error" message={error} onDismiss={() => setError(null)} /> : null}

      {/* Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <span className="text-xs font-medium text-slate-500">Average Asset Risk</span>
            <p className="mt-1 text-3xl font-bold text-slate-900">
              {data?.summary.avgAssetRisk ?? 0}
              <span className="text-sm font-normal text-slate-400"> / 100</span>
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <span className="text-xs font-medium text-slate-500">Average Vendor Risk</span>
            <p className="mt-1 text-3xl font-bold text-slate-900">
              {data?.summary.avgVendorRisk ?? 0}
              <span className="text-sm font-normal text-slate-400"> / 100</span>
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <span className="text-xs font-medium text-red-600">Critical / High Entities</span>
            <p className="mt-1 text-3xl font-bold text-red-700">
              {(data?.summary.criticalCount ?? 0) + (data?.summary.highCount ?? 0)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <span className="text-xs font-medium text-emerald-700">Medium / Low Entities</span>
            <p className="mt-1 text-3xl font-bold text-emerald-800">
              {(data?.summary.mediumCount ?? 0) + (data?.summary.lowCount ?? 0)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Personal-Data Asset Risk Comparison</CardTitle>
            <CardDescription>
              Sensitivity (25%) · Exposure (20%) · Control Gaps (30%) · Retention/Consent (15%) · Vendor/Cross-Border (10%)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EntityRiskComparisonChart
              items={(data?.assets ?? []).map((a) => ({
                name: a.assetName,
                score: a.riskScore,
                level: a.riskLevel,
              }))}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Third-Party Vendor Risk Comparison</CardTitle>
            <CardDescription>
              Data Access (25%) · Security Gaps (30%) · Contract/DPA (20%) · Assessment (15%) · Location (10%)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EntityRiskComparisonChart
              items={(data?.vendors ?? []).map((v) => ({
                name: v.vendorName,
                score: v.riskScore,
                level: v.riskLevel,
              }))}
            />
          </CardContent>
        </Card>
      </div>

      {/* Detailed Asset Risk Factor Cards */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">Asset Risk Factor Breakdown</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          {(data?.assets ?? []).map((asset) => (
            <Card key={asset.id}>
              <CardHeader className="flex-row items-start justify-between pb-2">
                <div>
                  <CardTitle className="text-base">{asset.assetName}</CardTitle>
                  <CardDescription>
                    {asset.department} · {asset.dataCategory}
                  </CardDescription>
                </div>
                <RiskBadge level={asset.riskLevel} score={asset.riskScore} />
              </CardHeader>
              <CardContent className="space-y-2.5 pt-2">
                {asset.riskFactors.map((f) => (
                  <div key={f.factor} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-800">
                        {f.factor} <span className="text-slate-400">({f.weight}%)</span>
                      </span>
                      <span className="font-semibold text-slate-700">
                        +{f.weightedPoints} / {f.weight} pts
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={
                          f.status === "Risk"
                            ? "h-full rounded-full bg-red-500"
                            : f.status === "Warning"
                            ? "h-full rounded-full bg-amber-500"
                            : "h-full rounded-full bg-emerald-500"
                        }
                        style={{ width: `${Math.min(100, f.rawScore)}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500">{f.explanation}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Detailed Vendor Risk Factor Cards */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">Vendor Risk Factor Breakdown</h2>
        <div className="grid gap-4 lg:grid-cols-3">
          {(data?.vendors ?? []).map((vendor) => (
            <Card key={vendor.id}>
              <CardHeader className="flex-row items-start justify-between pb-2">
                <div>
                  <CardTitle>{vendor.vendorName}</CardTitle>
                  <CardDescription>{vendor.processingLocation}</CardDescription>
                </div>
                <RiskBadge level={vendor.riskLevel} score={vendor.riskScore} />
              </CardHeader>
              <CardContent className="space-y-2 pt-2">
                {vendor.riskFactors.map((f) => (
                  <div key={f.factor} className="rounded-md bg-slate-50 p-2 text-[11px]">
                    <div className="flex items-center justify-between font-medium">
                      <span className="text-slate-800">{f.factor}</span>
                      <Badge
                        variant={
                          f.status === "Risk"
                            ? "critical"
                            : f.status === "Warning"
                            ? "warning"
                            : "success"
                        }
                      >
                        +{f.weightedPoints} pts
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-slate-500">{f.explanation}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
