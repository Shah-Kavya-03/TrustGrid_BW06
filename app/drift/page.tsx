"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Activity, CheckCircle2, RotateCcw, Search, Zap } from "lucide-react";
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
import type { DataAssetDTO, DriftEventDTO } from "@/types";

export default function DriftPage() {
  const [events, setEvents] = useState<DriftEventDTO[]>([]);
  const [assets, setAssets] = useState<DataAssetDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("All");
  const [scanning, setScanning] = useState(false);
  const [simOpen, setSimOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [simAssetId, setSimAssetId] = useState("");
  const [simParam, setSimParam] = useState<
    "encryptionEnabled" | "accessControlEnabled" | "loggingEnabled" | "logRetentionDays"
  >("encryptionEnabled");
  const [simBoolVal, setSimBoolVal] = useState<"false" | "true">("false");
  const [simNumVal, setSimNumVal] = useState("30");

  const loadDrift = useCallback(async () => {
    setLoading(true);
    try {
      const qs = statusFilter !== "All" ? `?status=${encodeURIComponent(statusFilter)}` : "";
      const res = await fetch(`/api/drift${qs}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load drift events.");
      setEvents(json.events || []);
      setAssets(json.assets || []);
      if (!simAssetId && json.assets?.[0]?.id) {
        setSimAssetId(json.assets[0].id);
      }
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to load drift records.",
      });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, simAssetId]);

  useEffect(() => {
    loadDrift();
  }, [loadDrift]);

  async function runBaselineScan() {
    setScanning(true);
    setMessage(null);
    try {
      const res = await fetch("/api/drift/detect", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Baseline scan failed.");
      setMessage({
        type: "success",
        text:
          json.newDriftCount > 0
            ? `Baseline scan detected ${json.newDriftCount} new configuration drift event(s).`
            : "Baseline scan complete — no new configuration deviations beyond existing open events.",
      });
      await loadDrift();
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Baseline scan failed.",
      });
    } finally {
      setScanning(false);
    }
  }

  async function handleSimulate(e: React.FormEvent) {
    e.preventDefault();
    if (!simAssetId) return;
    setScanning(true);
    setMessage(null);
    try {
      const res = await fetch("/api/drift/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetId: simAssetId,
          parameter: simParam,
          newValue: simParam === "logRetentionDays" ? Number(simNumVal) : simBoolVal === "true",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Simulation failed.");
      setSimOpen(false);
      setMessage({
        type: "success",
        text: json.changed
          ? `Configuration change simulated — ${json.eventsCreated} drift event(s) logged and risk scores recomputed.`
          : "Selected parameter already matched the requested value; no change event created.",
      });
      await loadDrift();
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Could not simulate change.",
      });
    } finally {
      setScanning(false);
    }
  }

  async function updateEvent(id: string, status: "Acknowledged" | "Resolved", restoreBaseline = false) {
    setBusyId(id);
    setMessage(null);
    try {
      const res = await fetch(`/api/drift/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, restoreBaseline }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update drift event.");
      setMessage({
        type: "success",
        text: restoreBaseline
          ? "Asset safeguard restored to baseline and drift event resolved."
          : `Drift event marked as ${status}.`,
      });
      await loadDrift();
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Update failed.",
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Configuration & Process Drift Detection"
        description="Change-based / simulated drift detection comparing current asset safeguard configurations against expected baselines."
        actions={
          <>
            <Button variant="outline" onClick={() => setSimOpen(true)}>
              <Zap className="h-4 w-4" /> Simulate Config Change
            </Button>
            <Button onClick={runBaselineScan} disabled={scanning}>
              <Search className="h-4 w-4" /> {scanning ? "Scanning..." : "Detect Drift (Baseline Scan)"}
            </Button>
          </>
        }
      />

      <AlertBanner
        type="info"
        message="MVP Scope Note: TrustGrid performs change-based and simulated configuration drift detection against registered asset baselines inside the database. It does not claim continuous real-time external cloud infrastructure monitoring."
      />

      {message ? (
        <AlertBanner
          type={message.type}
          message={message.text}
          onDismiss={() => setMessage(null)}
        />
      ) : null}

      {/* Filter */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <Activity className="h-4 w-4 text-blue-600" />
            Showing {events.length} drift event(s)
          </div>
          <div className="w-52">
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="All">All Statuses</option>
              <option value="Open">Open</option>
              <option value="Acknowledged">Acknowledged</option>
              <option value="Resolved">Resolved</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Drift Events Table */}
      <Card>
        <CardHeader>
          <CardTitle>Detected Drift Events</CardTitle>
          <CardDescription>
            Restore Baseline automatically reverts the affected safeguard in the database and recalculates asset risk.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <LoadingState message="Loading configuration drift history..." />
          ) : events.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No configuration drift events found"
                description="Run a baseline scan or simulate a configuration change to observe drift detection."
                action={
                  <Button size="sm" onClick={() => setSimOpen(true)}>
                    Simulate Config Change
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="tg-scroll overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Asset &amp; Parameter</th>
                    <th className="px-4 py-3">Configuration Change</th>
                    <th className="px-4 py-3">Severity</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Recommended Action</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {events.map((ev) => (
                    <tr key={ev.id} className="hover:bg-slate-50/70 align-top">
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <p className="text-xs font-semibold text-slate-900">{ev.assetName}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {ev.parameterName} · {ev.source}
                        </p>
                        <p className="text-[11px] text-slate-400">{formatDateTime(ev.detectedAt)}</p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-xs">
                          <Badge variant="neutral">{ev.previousValue}</Badge>
                          <span className="text-slate-400">→</span>
                          <Badge
                            variant={
                              ev.currentValue === "Disabled" || ev.severity === "Critical" || ev.severity === "High"
                                ? "critical"
                                : "info"
                            }
                          >
                            {ev.currentValue}
                          </Badge>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <RiskBadge level={ev.severity} />
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusBadge status={ev.status} />
                      </td>
                      <td className="max-w-xs px-4 py-3.5 text-xs text-slate-600">
                        {ev.recommendation}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        {ev.status !== "Resolved" ? (
                          <div className="inline-flex flex-col items-end gap-1.5 sm:flex-row">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busyId === ev.id}
                              onClick={() => updateEvent(ev.id, "Resolved", true)}
                            >
                              <RotateCcw className="h-3.5 w-3.5" /> Restore Baseline
                            </Button>
                            {ev.status === "Open" ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={busyId === ev.id}
                                onClick={() => updateEvent(ev.id, "Acknowledged", false)}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" /> Ack
                              </Button>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-[11px] text-emerald-700 font-medium">
                            Resolved
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Simulate Configuration Change Modal */}
      <Modal
        open={simOpen}
        onClose={() => setSimOpen(false)}
        title="Simulate Configuration Change"
        description="Updates the selected asset configuration in the database and runs change-based drift detection."
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSimulate} className="space-y-4">
          <div>
            <Label htmlFor="simAsset">Target Data Asset</Label>
            <Select
              id="simAsset"
              className="mt-1"
              value={simAssetId}
              onChange={(e) => setSimAssetId(e.target.value)}
            >
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.assetName}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="simParam">Safeguard Parameter</Label>
            <Select
              id="simParam"
              className="mt-1"
              value={simParam}
              onChange={(e) => setSimParam(e.target.value as typeof simParam)}
            >
              <option value="encryptionEnabled">Encryption</option>
              <option value="accessControlEnabled">Access Control</option>
              <option value="loggingEnabled">Audit Logging</option>
              <option value="logRetentionDays">Log Retention Days</option>
            </Select>
          </div>
          {simParam === "logRetentionDays" ? (
            <div>
              <Label htmlFor="simNumVal">New Log Retention (Days)</Label>
              <Input
                id="simNumVal"
                type="number"
                min={0}
                max={3650}
                className="mt-1"
                value={simNumVal}
                onChange={(e) => setSimNumVal(e.target.value)}
              />
            </div>
          ) : (
            <div>
              <Label htmlFor="simBoolVal">New State</Label>
              <Select
                id="simBoolVal"
                className="mt-1"
                value={simBoolVal}
                onChange={(e) => setSimBoolVal(e.target.value as "true" | "false")}
              >
                <option value="false">Disabled (Simulate Safeguard Regression)</option>
                <option value="true">Enabled (Simulate Safeguard Remediation)</option>
              </Select>
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button variant="outline" onClick={() => setSimOpen(false)} disabled={scanning}>
              Cancel
            </Button>
            <Button type="submit" disabled={scanning}>
              {scanning ? "Applying..." : "Apply & Detect Drift"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
