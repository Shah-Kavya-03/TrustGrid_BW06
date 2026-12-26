"use client";

import React, { useEffect, useState } from "react";
import { Save } from "lucide-react";
import {
  AlertBanner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  LoadingState,
  PageHeader,
} from "@/components/ui/primitives";
import { LEGAL_DISCLAIMER } from "@/lib/constants/regulatory";
import type { OrganizationDTO } from "@/types";

export default function SettingsPage() {
  const [org, setOrg] = useState<OrganizationDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/settings", { cache: "no-store" });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load settings.");
        setOrg(json.organization);
      } catch (err) {
        setMessage({
          type: "error",
          text: err instanceof Error ? err.message : "Could not load settings.",
        });
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!org) return;
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: org.name,
          industry: org.industry,
          country: org.country,
          dpoName: org.dpoName,
          dpoEmail: org.dpoEmail,
          grievanceOfficerContact: org.grievanceOfficerContact,
          certInPocEmail: org.certInPocEmail,
          ntpSyncConfigured: org.ntpSyncConfigured,
          incidentResponsePlan: org.incidentResponsePlan,
          privacyNoticePublished: org.privacyNoticePublished,
          breachNotificationSop: org.breachNotificationSop,
          grievancePortalActive: org.grievancePortalActive,
          ollamaBaseUrl: org.ollamaBaseUrl,
          ollamaModel: org.ollamaModel,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save settings.");
      setOrg(json.organization);
      setMessage({
        type: "success",
        text: "Organization settings saved. Re-run an assessment to reflect governance changes in your compliance score.",
      });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Save failed.",
      });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <LoadingState message="Loading organization settings..." />;
  }

  if (!org) {
    return (
      <AlertBanner
        type="error"
        message="Organization record not found. Run database push and seed scripts before editing settings."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organization Settings"
        description="Manage organization profile, DPO/grievance contacts, CERT-In readiness flags, and optional local Ollama configuration."
      />

      {message ? (
        <AlertBanner
          type={message.type}
          message={message.text}
          onDismiss={() => setMessage(null)}
        />
      ) : null}

      <form onSubmit={handleSave} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Organization Profile &amp; Governance Contacts</CardTitle>
            <CardDescription>
              Used by the DPDP Rules 2025 (Rule 9) and CERT-In PoC assessment checks and PDF reports.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="orgName">Organization Name</Label>
              <Input
                id="orgName"
                className="mt-1"
                value={org.name}
                onChange={(e) => setOrg({ ...org, name: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="industry">Industry</Label>
              <Input
                id="industry"
                className="mt-1"
                value={org.industry}
                onChange={(e) => setOrg({ ...org, industry: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="dpoName">DPO / Designated Contact Name</Label>
              <Input
                id="dpoName"
                className="mt-1"
                value={org.dpoName}
                onChange={(e) => setOrg({ ...org, dpoName: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="dpoEmail">DPO Email</Label>
              <Input
                id="dpoEmail"
                type="email"
                className="mt-1"
                value={org.dpoEmail}
                onChange={(e) => setOrg({ ...org, dpoEmail: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="grievanceContact">Grievance Officer Contact Details</Label>
              <Input
                id="grievanceContact"
                className="mt-1"
                value={org.grievanceOfficerContact}
                onChange={(e) =>
                  setOrg({ ...org, grievanceOfficerContact: e.target.value })
                }
              />
            </div>
            <div>
              <Label htmlFor="certInPoc">CERT-In Designated PoC Email</Label>
              <Input
                id="certInPoc"
                type="email"
                className="mt-1"
                value={org.certInPocEmail}
                onChange={(e) => setOrg({ ...org, certInPocEmail: e.target.value })}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Organizational Readiness Controls</CardTitle>
            <CardDescription>
              Directly evaluated by the deterministic compliance assessment engine.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { key: "privacyNoticePublished", label: "Privacy Notice Published (DPDP S5)" },
              { key: "breachNotificationSop", label: "Breach Notification SOP (DPDP S8(6) / R7)" },
              { key: "grievancePortalActive", label: "Grievance Redressal Portal Active (S13)" },
              { key: "incidentResponsePlan", label: "Incident Response Plan (CERT-In 6-Hr)" },
              { key: "ntpSyncConfigured", label: "NPL/NIC NTP Clock Sync Configured" },
            ].map(({ key, label }) => (
              <label
                key={key}
                className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs font-medium text-slate-800"
              >
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded"
                  checked={Boolean(org[key as keyof OrganizationDTO])}
                  onChange={(e) => setOrg({ ...org, [key]: e.target.checked })}
                />
                {label}
              </label>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Optional Local AI (Ollama)</CardTitle>
            <CardDescription>
              Core platform functionality works 100% without AI. Configure a local Ollama instance only if you wish to enhance executive summaries on the Reports page.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="ollamaUrl">Local Ollama Base URL</Label>
              <Input
                id="ollamaUrl"
                className="mt-1"
                value={org.ollamaBaseUrl}
                onChange={(e) => setOrg({ ...org, ollamaBaseUrl: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="ollamaModel">Model Name</Label>
              <Input
                id="ollamaModel"
                className="mt-1"
                value={org.ollamaModel}
                onChange={(e) => setOrg({ ...org, ollamaModel: e.target.value })}
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? "Saving Settings..." : "Save Settings"}
          </Button>
        </div>
      </form>

      <AlertBanner type="info" message={LEGAL_DISCLAIMER} />
    </div>
  );
}
