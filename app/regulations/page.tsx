"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BookOpen, ChevronDown, ChevronUp, ExternalLink, Search, ShieldAlert } from "lucide-react";
import {
  AlertBanner,
  Badge,
  Card,
  CardContent,
  EmptyState,
  Input,
  LoadingState,
  PageHeader,
  RiskBadge,
  Select,
} from "@/components/ui/primitives";
import { FRAMEWORKS, LEGAL_DISCLAIMER } from "@/lib/constants/regulatory";
import type { RegulatoryRequirementDTO } from "@/types";

export default function RegulationsPage() {
  const [requirements, setRequirements] = useState<RegulatoryRequirementDTO[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [framework, setFramework] = useState("All");
  const [category, setCategory] = useState("All");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadRegulations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (framework !== "All") params.set("framework", framework);
      if (category !== "All") params.set("category", category);
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/regulations?${params.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load regulatory requirements.");
      setRequirements(json.requirements);
      setCategories(json.categories || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load requirements.");
    } finally {
      setLoading(false);
    }
  }, [framework, category, search]);

  useEffect(() => {
    const t = setTimeout(loadRegulations, 160);
    return () => clearTimeout(t);
  }, [loadRegulations]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Regulatory Knowledge Base"
        description="Traceable requirements mapped from official MeitY DPDP Act 2023, DPDP Rules 2025 (G.S.R. 846(E)), and CERT-In Directions 2022 sources."
      />

      <AlertBanner type="info" message={LEGAL_DISCLAIMER} />

      {error ? <AlertBanner type="error" message={error} onDismiss={() => setError(null)} /> : null}

      <Card>
        <CardContent className="grid gap-3 p-4 md:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search requirement ID, section, keyword..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={framework} onChange={(e) => setFramework(e.target.value)}>
            <option value="All">All Regulatory Frameworks</option>
            {FRAMEWORKS.map((fw) => (
              <option key={fw} value={fw}>
                {fw}
              </option>
            ))}
          </Select>
          <Select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="All">All Compliance Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </Select>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState message="Loading regulatory requirements..." />
      ) : requirements.length === 0 ? (
        <EmptyState
          title="No matching requirements"
          description="Try clearing search keywords or switching the framework filter."
        />
      ) : (
        <div className="space-y-3">
          {requirements.map((req) => {
            const expanded = expandedId === req.id;
            return (
              <Card key={req.id} className="overflow-hidden">
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : req.id)}
                  className="flex w-full items-start justify-between gap-4 p-5 text-left transition-colors hover:bg-slate-50/70"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                        <BookOpen className="h-3 w-3" />
                        {req.requirementCode}
                      </span>
                      <Badge variant="info">{req.framework}</Badge>
                      <Badge variant="neutral">{req.complianceCategory}</Badge>
                      <RiskBadge level={req.riskLevel} />
                      <Badge
                        variant={
                          req.applicability === "Applicable" ? "success" : "warning"
                        }
                      >
                        {req.applicability}
                      </Badge>
                    </div>
                    <h3 className="mt-2 text-sm font-semibold text-slate-900">{req.title}</h3>
                    <p className="mt-1 text-xs text-slate-600">{req.description}</p>
                  </div>
                  <div className="shrink-0 pt-1 text-slate-400">
                    {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </div>
                </button>

                {expanded ? (
                  <div className="border-t border-slate-200 bg-slate-50/80 px-5 py-4 text-xs">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <span className="font-semibold uppercase tracking-wide text-slate-500">
                          Legal Reference
                        </span>
                        <p className="mt-1 font-medium text-slate-900">{req.legalReference}</p>
                      </div>
                      <div>
                        <span className="font-semibold uppercase tracking-wide text-slate-500">
                          Effective Date / Phase
                        </span>
                        <p className="mt-1 text-slate-800">{req.effectiveDate}</p>
                      </div>
                      <div>
                        <span className="font-semibold uppercase tracking-wide text-slate-500">
                          Expected Organizational Control
                        </span>
                        <p className="mt-1 text-slate-800">{req.expectedControl}</p>
                      </div>
                      <div>
                        <span className="font-semibold uppercase tracking-wide text-slate-500">
                          Evidence Required
                        </span>
                        <p className="mt-1 text-slate-800">{req.evidenceRequired}</p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-800">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        {req.mappingVerificationStatus}
                      </span>
                      <a
                        href={req.officialSourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 font-medium text-blue-700 hover:bg-blue-100"
                      >
                        Official Reference <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
