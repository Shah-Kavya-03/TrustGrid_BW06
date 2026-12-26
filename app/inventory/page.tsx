"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, Pencil, Plus, Search, Trash2 } from "lucide-react";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Input,
  Label,
  LoadingState,
  PageHeader,
  RiskBadge,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { ConfirmDialog, Modal } from "@/components/ui/dialog";
import { CONSENT_STATUSES, DATA_CATEGORIES } from "@/lib/validation/schemas";
import { parseCommaList } from "@/lib/utils";
import type { DataAssetDTO, VendorDTO } from "@/types";

const assetFormSchema = z.object({
  assetName: z.string().trim().min(2, "Asset name is required."),
  description: z.string().trim().min(5, "Provide a brief description."),
  department: z.string().trim().min(2, "Department is required."),
  dataCategory: z.string().trim().min(2, "Category is required."),
  dataFieldsText: z.string().trim().min(2, "Enter comma-separated fields (e.g. Name, Email)."),
  processingPurpose: z.string().trim().min(3, "Processing purpose is required."),
  collectionMethod: z.string().trim().min(2, "Collection method is required."),
  storageLocation: z.string().trim().min(2, "Storage location is required."),
  retentionPeriod: z.string().trim().min(2, "Retention period is required."),
  retentionMonths: z.coerce.number().int().min(1).max(360),
  logRetentionDays: z.coerce.number().int().min(0).max(3650),
  estimatedRecords: z.coerce.number().int().min(0).max(100000000),
  dataOwner: z.string().trim().min(2, "Data owner is required."),
  thirdPartySharing: z.boolean(),
  encryptionEnabled: z.boolean(),
  accessControlEnabled: z.boolean(),
  loggingEnabled: z.boolean(),
  consentStatus: z.enum(CONSENT_STATUSES),
  evidenceAvailable: z.boolean(),
});

type AssetFormValues = z.infer<typeof assetFormSchema>;

const DEFAULT_VALUES: AssetFormValues = {
  assetName: "",
  description: "",
  department: "Engineering",
  dataCategory: "Personal",
  dataFieldsText: "Name, Email, Phone",
  processingPurpose: "",
  collectionMethod: "Web Form",
  storageLocation: "AWS ap-south-1 (Mumbai, India)",
  retentionPeriod: "36 months",
  retentionMonths: 36,
  logRetentionDays: 180,
  estimatedRecords: 5000,
  dataOwner: "",
  thirdPartySharing: false,
  encryptionEnabled: true,
  accessControlEnabled: true,
  loggingEnabled: true,
  consentStatus: "Required - Active",
  evidenceAvailable: true,
};

export default function InventoryPage() {
  const [assets, setAssets] = useState<DataAssetDTO[]>([]);
  const [vendors, setVendors] = useState<VendorDTO[]>([]);
  const [selectedVendorIds, setSelectedVendorIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [riskFilter, setRiskFilter] = useState("All");
  const [encryptionFilter, setEncryptionFilter] = useState("All");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<DataAssetDTO | null>(null);
  const [viewing, setViewing] = useState<DataAssetDTO | null>(null);
  const [deleting, setDeleting] = useState<DataAssetDTO | null>(null);
  const [saving, setSaving] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AssetFormValues>({
    resolver: zodResolver(assetFormSchema),
    defaultValues: DEFAULT_VALUES,
  });

  const loadAssets = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (categoryFilter !== "All") params.set("category", categoryFilter);
      if (riskFilter !== "All") params.set("riskLevel", riskFilter);
      if (encryptionFilter !== "All") params.set("encryption", encryptionFilter);

      const res = await fetch(`/api/assets?${params.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load inventory.");
      setAssets(json.assets);
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Could not load assets.",
      });
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, riskFilter, encryptionFilter]);

  useEffect(() => {
    const t = setTimeout(loadAssets, 180);
    return () => clearTimeout(t);
  }, [loadAssets]);

  useEffect(() => {
    fetch("/api/vendors", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { vendors: [] }))
      .then((json) => setVendors(json.vendors || []))
      .catch(() => {});
  }, []);

  function openAdd() {
    setEditing(null);
    setSelectedVendorIds([]);
    reset(DEFAULT_VALUES);
    setFormOpen(true);
  }

  function openEdit(asset: DataAssetDTO) {
    setEditing(asset);
    setSelectedVendorIds(asset.linkedVendorIds || []);
    reset({
      assetName: asset.assetName,
      description: asset.description,
      department: asset.department,
      dataCategory: asset.dataCategory,
      dataFieldsText: asset.dataFields.join(", "),
      processingPurpose: asset.processingPurpose,
      collectionMethod: asset.collectionMethod,
      storageLocation: asset.storageLocation,
      retentionPeriod: asset.retentionPeriod,
      retentionMonths: asset.retentionMonths,
      logRetentionDays: asset.logRetentionDays,
      estimatedRecords: asset.estimatedRecords,
      dataOwner: asset.dataOwner,
      thirdPartySharing: asset.thirdPartySharing,
      encryptionEnabled: asset.encryptionEnabled,
      accessControlEnabled: asset.accessControlEnabled,
      loggingEnabled: asset.loggingEnabled,
      consentStatus: asset.consentStatus as AssetFormValues["consentStatus"],
      evidenceAvailable: asset.evidenceAvailable,
    });
    setFormOpen(true);
  }

  async function onSubmit(values: AssetFormValues) {
    setSaving(true);
    setMessage(null);
    const payload = {
      assetName: values.assetName,
      description: values.description,
      department: values.department,
      dataCategory: values.dataCategory,
      dataFields: parseCommaList(values.dataFieldsText),
      processingPurpose: values.processingPurpose,
      collectionMethod: values.collectionMethod,
      storageLocation: values.storageLocation,
      retentionPeriod: values.retentionPeriod,
      retentionMonths: values.retentionMonths,
      logRetentionDays: values.logRetentionDays,
      estimatedRecords: values.estimatedRecords,
      dataOwner: values.dataOwner,
      thirdPartySharing: values.thirdPartySharing || selectedVendorIds.length > 0,
      linkedVendorIds: selectedVendorIds,
      encryptionEnabled: values.encryptionEnabled,
      accessControlEnabled: values.accessControlEnabled,
      loggingEnabled: values.loggingEnabled,
      consentStatus: values.consentStatus,
      evidenceAvailable: values.evidenceAvailable,
    };

    try {
      const url = editing ? `/api/assets/${editing.id}` : "/api/assets";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save asset.");

      setFormOpen(false);
      setMessage({
        type: "success",
        text: editing
          ? `Updated "${values.assetName}". Risk score recomputed${
              json.driftEventsCreated > 0
                ? ` and ${json.driftEventsCreated} configuration drift event(s) recorded.`
                : "."
            }`
          : `Added "${values.assetName}" to the personal-data inventory.`,
      });
      await loadAssets();
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Save failed.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/assets/${deleting.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete asset.");
      setMessage({ type: "success", text: `Deleted "${deleting.assetName}".` });
      setDeleting(null);
      await loadAssets();
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Delete failed.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Personal Data Inventory"
        description="Register, classify, and track security safeguards for systems processing personal data."
        actions={
          <Button onClick={openAdd}>
            <Plus className="h-4 w-4" /> Add Asset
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

      {/* Filter Toolbar */}
      <Card>
        <CardContent className="grid gap-3 p-4 md:grid-cols-4">
          <div className="relative md:col-span-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search name, owner, field..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="All">All Data Categories</option>
            {DATA_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <Select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)}>
            <option value="All">All Risk Levels</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </Select>
          <Select value={encryptionFilter} onChange={(e) => setEncryptionFilter(e.target.value)}>
            <option value="All">Encryption: Any</option>
            <option value="enabled">Encryption Enabled</option>
            <option value="disabled">Encryption Disabled</option>
          </Select>
        </CardContent>
      </Card>

      {/* Data Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <LoadingState message="Loading personal-data inventory..." />
          ) : assets.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No personal-data assets found"
                description="Add an asset or adjust your search/filter criteria."
                action={
                  <Button size="sm" onClick={openAdd}>
                    <Plus className="h-3.5 w-3.5" /> Add Asset
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="tg-scroll overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Asset</th>
                    <th className="px-4 py-3">Category &amp; Dept</th>
                    <th className="px-4 py-3">Controls</th>
                    <th className="px-4 py-3">Consent</th>
                    <th className="px-4 py-3">Risk Score</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {assets.map((asset) => (
                    <tr key={asset.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-900">{asset.assetName}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Owner: {asset.dataOwner} · {asset.dataFields.length} fields
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs font-medium text-slate-800">{asset.dataCategory}</p>
                        <p className="text-[11px] text-slate-500">{asset.department}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1">
                          <Badge variant={asset.encryptionEnabled ? "success" : "critical"}>
                            Enc {asset.encryptionEnabled ? "On" : "Off"}
                          </Badge>
                          <Badge variant={asset.accessControlEnabled ? "success" : "danger"}>
                            ACL {asset.accessControlEnabled ? "On" : "Off"}
                          </Badge>
                          <Badge variant={asset.loggingEnabled ? "success" : "warning"}>
                            Log {asset.loggingEnabled ? `${asset.logRetentionDays}d` : "Off"}
                          </Badge>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                        {asset.consentStatus}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <RiskBadge level={asset.riskLevel} score={asset.riskScore} />
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            title="View details & risk breakdown"
                            onClick={() => setViewing(asset)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Edit asset"
                            onClick={() => openEdit(asset)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Delete asset"
                            onClick={() => setDeleting(asset)}
                            className="text-red-600 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Asset: ${editing.assetName}` : "Add Personal Data Asset"}
        description="Changing encryption, access control, logging, or log retention automatically logs a drift event."
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="assetName">Asset Name *</Label>
              <Input id="assetName" className="mt-1" {...register("assetName")} />
              {errors.assetName ? (
                <p className="mt-1 text-xs text-red-600">{errors.assetName.message}</p>
              ) : null}
            </div>
            <div>
              <Label htmlFor="department">Department *</Label>
              <Input id="department" className="mt-1" {...register("department")} />
            </div>
            <div>
              <Label htmlFor="dataCategory">Data Category *</Label>
              <Select id="dataCategory" className="mt-1" {...register("dataCategory")}>
                {DATA_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="dataOwner">Data Owner *</Label>
              <Input id="dataOwner" className="mt-1" {...register("dataOwner")} />
              {errors.dataOwner ? (
                <p className="mt-1 text-xs text-red-600">{errors.dataOwner.message}</p>
              ) : null}
            </div>
          </div>

          <div>
            <Label htmlFor="description">Description *</Label>
            <Textarea id="description" className="mt-1" {...register("description")} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="dataFieldsText">Personal-Data Fields (comma-separated) *</Label>
              <Input id="dataFieldsText" className="mt-1" {...register("dataFieldsText")} />
              {errors.dataFieldsText ? (
                <p className="mt-1 text-xs text-red-600">{errors.dataFieldsText.message}</p>
              ) : null}
            </div>
            <div>
              <Label htmlFor="collectionMethod">Collection Method</Label>
              <Input id="collectionMethod" className="mt-1" {...register("collectionMethod")} />
            </div>
          </div>

          <div>
            <Label htmlFor="processingPurpose">Processing Purpose *</Label>
            <Input id="processingPurpose" className="mt-1" {...register("processingPurpose")} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="storageLocation">Storage Location *</Label>
              <Input id="storageLocation" className="mt-1" {...register("storageLocation")} />
            </div>
            <div>
              <Label htmlFor="consentStatus">Consent Status</Label>
              <Select id="consentStatus" className="mt-1" {...register("consentStatus")}>
                {CONSENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="retentionPeriod">Retention Period Description *</Label>
              <Input id="retentionPeriod" className="mt-1" {...register("retentionPeriod")} />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <Label htmlFor="retentionMonths">Retention (mo)</Label>
                <Input id="retentionMonths" type="number" className="mt-1" {...register("retentionMonths")} />
              </div>
              <div>
                <Label htmlFor="logRetentionDays">Logs (days)</Label>
                <Input id="logRetentionDays" type="number" className="mt-1" {...register("logRetentionDays")} />
              </div>
              <div>
                <Label htmlFor="estimatedRecords">Records</Label>
                <Input id="estimatedRecords" type="number" className="mt-1" {...register("estimatedRecords")} />
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-600">
              Security Safeguards &amp; Governance Flags
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-800">
                <input type="checkbox" className="h-4 w-4 rounded" {...register("encryptionEnabled")} />
                Encryption Enabled
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-800">
                <input type="checkbox" className="h-4 w-4 rounded" {...register("accessControlEnabled")} />
                Access Control Enabled
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-800">
                <input type="checkbox" className="h-4 w-4 rounded" {...register("loggingEnabled")} />
                Audit Logging Enabled
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-800">
                <input type="checkbox" className="h-4 w-4 rounded" {...register("thirdPartySharing")} />
                Third-Party Sharing
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-800">
                <input type="checkbox" className="h-4 w-4 rounded" {...register("evidenceAvailable")} />
                Evidence Available
              </label>
            </div>
          </div>

          {vendors.length > 0 ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
                Linked Third-Party Vendors (Updates Data Flow Map &amp; Risk Score)
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {vendors.map((v) => {
                  const checked = selectedVendorIds.includes(v.id);
                  return (
                    <label
                      key={v.id}
                      className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800"
                    >
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded"
                        checked={checked}
                        onChange={(e) => {
                          setSelectedVendorIds((prev) =>
                            e.target.checked
                              ? [...prev, v.id]
                              : prev.filter((id) => id !== v.id)
                          );
                        }}
                      />
                      <span className="truncate font-medium">{v.vendorName}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : editing ? "Save Changes" : "Create Asset"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Asset Detail & Risk Factor Breakdown Modal */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.assetName ?? "Asset Details"}
        description={viewing ? `${viewing.department} · ${viewing.dataCategory}` : undefined}
        maxWidthClass="max-w-2xl"
      >
        {viewing ? (
          <div className="space-y-5">
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="text-xs text-slate-500">Computed Demonstration Risk Score</p>
                <p className="text-2xl font-bold text-slate-900">{viewing.riskScore} / 100</p>
              </div>
              <RiskBadge level={viewing.riskLevel} />
            </div>

            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <div>
                <span className="font-semibold text-slate-500">Storage Location</span>
                <p className="mt-0.5 text-slate-900">{viewing.storageLocation}</p>
              </div>
              <div>
                <span className="font-semibold text-slate-500">Retention Period</span>
                <p className="mt-0.5 text-slate-900">
                  {viewing.retentionPeriod} ({viewing.retentionMonths} months)
                </p>
              </div>
              <div>
                <span className="font-semibold text-slate-500">Processing Purpose</span>
                <p className="mt-0.5 text-slate-900">{viewing.processingPurpose}</p>
              </div>
              <div>
                <span className="font-semibold text-slate-500">Consent Status</span>
                <p className="mt-0.5 text-slate-900">{viewing.consentStatus}</p>
              </div>
              <div className="sm:col-span-2">
                <span className="font-semibold text-slate-500">Personal-Data Fields</span>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {viewing.dataFields.map((field) => (
                    <Badge key={field} variant="info">
                      {field}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
                Explainable Weighted Risk Factors
              </h4>
              <div className="space-y-2">
                {viewing.riskFactors.map((f) => (
                  <div
                    key={f.factor}
                    className="rounded-lg border border-slate-200 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        {f.factor} (weight {f.weight}%)
                      </span>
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
                    <p className="mt-1 text-slate-600">{f.explanation}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={saving}
        title="Delete Personal Data Asset"
        description={`Are you sure you want to permanently remove "${deleting?.assetName}" and its associated configuration drift events? This action cannot be undone.`}
        confirmLabel="Delete Asset"
      />
    </div>
  );
}
