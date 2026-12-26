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
  StatusBadge,
  Textarea,
} from "@/components/ui/primitives";
import { ConfirmDialog, Modal } from "@/components/ui/dialog";
import {
  VENDOR_ASSESSMENT_STATUSES,
  VENDOR_CONTRACT_STATUSES,
} from "@/lib/validation/schemas";
import { formatDate, parseCommaList } from "@/lib/utils";
import type { VendorDTO } from "@/types";

const vendorFormSchema = z.object({
  vendorName: z.string().trim().min(2, "Vendor name is required."),
  category: z.string().trim().min(2, "Category is required."),
  services: z.string().trim().min(3, "Describe services provided."),
  personalDataAccessedText: z.string().trim().min(2, "List comma-separated data fields."),
  dataSharingPurpose: z.string().trim().min(2, "Purpose is required."),
  processingLocation: z.string().trim().min(2, "Processing location is required."),
  contractStatus: z.enum(VENDOR_CONTRACT_STATUSES),
  securityAssessmentStatus: z.enum(VENDOR_ASSESSMENT_STATUSES),
  encryptionEnabled: z.boolean(),
  accessControlEnabled: z.boolean(),
  lastAssessmentDate: z.string().optional(),
});

type VendorFormValues = z.infer<typeof vendorFormSchema>;

const DEFAULT_VENDOR: VendorFormValues = {
  vendorName: "",
  category: "SaaS Processor",
  services: "",
  personalDataAccessedText: "Name, Email",
  dataSharingPurpose: "",
  processingLocation: "India",
  contractStatus: "Active - DPA Signed",
  securityAssessmentStatus: "Pending",
  encryptionEnabled: true,
  accessControlEnabled: true,
  lastAssessmentDate: new Date().toISOString().slice(0, 10),
};

export default function VendorsPage() {
  const [vendors, setVendors] = useState<VendorDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [riskFilter, setRiskFilter] = useState("All");
  const [contractFilter, setContractFilter] = useState("All");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<VendorDTO | null>(null);
  const [viewing, setViewing] = useState<VendorDTO | null>(null);
  const [deleting, setDeleting] = useState<VendorDTO | null>(null);
  const [saving, setSaving] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<VendorFormValues>({
    resolver: zodResolver(vendorFormSchema),
    defaultValues: DEFAULT_VENDOR,
  });

  const loadVendors = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (riskFilter !== "All") params.set("riskLevel", riskFilter);
      if (contractFilter !== "All") params.set("contractStatus", contractFilter);

      const res = await fetch(`/api/vendors?${params.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load vendors.");
      setVendors(json.vendors);
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Could not load vendors.",
      });
    } finally {
      setLoading(false);
    }
  }, [search, riskFilter, contractFilter]);

  useEffect(() => {
    const t = setTimeout(loadVendors, 180);
    return () => clearTimeout(t);
  }, [loadVendors]);

  function openAdd() {
    setEditing(null);
    reset(DEFAULT_VENDOR);
    setFormOpen(true);
  }

  function openEdit(vendor: VendorDTO) {
    setEditing(vendor);
    reset({
      vendorName: vendor.vendorName,
      category: vendor.category,
      services: vendor.services,
      personalDataAccessedText: vendor.personalDataAccessed.join(", "),
      dataSharingPurpose: vendor.dataSharingPurpose,
      processingLocation: vendor.processingLocation,
      contractStatus: vendor.contractStatus as VendorFormValues["contractStatus"],
      securityAssessmentStatus:
        vendor.securityAssessmentStatus as VendorFormValues["securityAssessmentStatus"],
      encryptionEnabled: vendor.encryptionEnabled,
      accessControlEnabled: vendor.accessControlEnabled,
      lastAssessmentDate: vendor.lastAssessmentDate
        ? vendor.lastAssessmentDate.slice(0, 10)
        : "",
    });
    setFormOpen(true);
  }

  async function onSubmit(values: VendorFormValues) {
    setSaving(true);
    setMessage(null);
    const payload = {
      vendorName: values.vendorName,
      category: values.category,
      services: values.services,
      personalDataAccessed: parseCommaList(values.personalDataAccessedText),
      dataSharingPurpose: values.dataSharingPurpose,
      processingLocation: values.processingLocation,
      contractStatus: values.contractStatus,
      securityAssessmentStatus: values.securityAssessmentStatus,
      encryptionEnabled: values.encryptionEnabled,
      accessControlEnabled: values.accessControlEnabled,
      lastAssessmentDate: values.lastAssessmentDate || null,
    };

    try {
      const url = editing ? `/api/vendors/${editing.id}` : "/api/vendors";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save vendor.");

      setFormOpen(false);
      setMessage({
        type: "success",
        text: editing
          ? `Updated vendor "${values.vendorName}" and recomputed linked asset risk scores.`
          : `Added vendor "${values.vendorName}".`,
      });
      await loadVendors();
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
      const res = await fetch(`/api/vendors/${deleting.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete vendor.");
      setMessage({ type: "success", text: `Deleted vendor "${deleting.vendorName}".` });
      setDeleting(null);
      await loadVendors();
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
        title="Third-Party Vendor Management"
        description="Track Data Processors, contract/DPA status, security posture, and explainable vendor risk scores."
        actions={
          <Button onClick={openAdd}>
            <Plus className="h-4 w-4" /> Add Vendor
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

      <Card>
        <CardContent className="grid gap-3 p-4 md:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search vendor, category, location..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)}>
            <option value="All">All Risk Levels</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </Select>
          <Select value={contractFilter} onChange={(e) => setContractFilter(e.target.value)}>
            <option value="All">All Contract Statuses</option>
            {VENDOR_CONTRACT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <LoadingState message="Loading vendor records..." />
          ) : vendors.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No vendor records found"
                description="Register a third-party processor or adjust your filters."
                action={
                  <Button size="sm" onClick={openAdd}>
                    <Plus className="h-3.5 w-3.5" /> Add Vendor
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="tg-scroll overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Vendor</th>
                    <th className="px-4 py-3">Location &amp; Contract</th>
                    <th className="px-4 py-3">Security Posture</th>
                    <th className="px-4 py-3">Assessment</th>
                    <th className="px-4 py-3">Risk Rating</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {vendors.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-900">{v.vendorName}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{v.category}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs font-medium text-slate-800">{v.processingLocation}</p>
                        <p className="text-[11px] text-slate-500">{v.contractStatus}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1">
                          <Badge variant={v.encryptionEnabled ? "success" : "critical"}>
                            Enc {v.encryptionEnabled ? "On" : "Off"}
                          </Badge>
                          <Badge variant={v.accessControlEnabled ? "success" : "danger"}>
                            ACL {v.accessControlEnabled ? "On" : "Off"}
                          </Badge>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusBadge status={v.securityAssessmentStatus} />
                        <span className="mt-0.5 block text-[11px] text-slate-500">
                          {formatDate(v.lastAssessmentDate)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <RiskBadge level={v.riskLevel} score={v.riskScore} />
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            title="View vendor risk breakdown"
                            onClick={() => setViewing(v)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Edit vendor"
                            onClick={() => openEdit(v)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Delete vendor"
                            onClick={() => setDeleting(v)}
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

      {/* Add / Edit Vendor Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Vendor: ${editing.vendorName}` : "Register Third-Party Vendor"}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="vendorName">Vendor Name *</Label>
              <Input id="vendorName" className="mt-1" {...register("vendorName")} />
              {errors.vendorName ? (
                <p className="mt-1 text-xs text-red-600">{errors.vendorName.message}</p>
              ) : null}
            </div>
            <div>
              <Label htmlFor="category">Vendor Category *</Label>
              <Input id="category" className="mt-1" {...register("category")} />
            </div>
          </div>

          <div>
            <Label htmlFor="services">Services Provided *</Label>
            <Textarea id="services" className="mt-1" {...register("services")} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="personalDataAccessedText">Personal Data Accessed (comma-separated) *</Label>
              <Input
                id="personalDataAccessedText"
                className="mt-1"
                {...register("personalDataAccessedText")}
              />
            </div>
            <div>
              <Label htmlFor="processingLocation">Data Processing Location *</Label>
              <Input id="processingLocation" className="mt-1" {...register("processingLocation")} />
            </div>
          </div>

          <div>
            <Label htmlFor="dataSharingPurpose">Data-Sharing Purpose *</Label>
            <Input id="dataSharingPurpose" className="mt-1" {...register("dataSharingPurpose")} />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="contractStatus">Contract / DPA Status</Label>
              <Select id="contractStatus" className="mt-1" {...register("contractStatus")}>
                {VENDOR_CONTRACT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="securityAssessmentStatus">Security Assessment</Label>
              <Select
                id="securityAssessmentStatus"
                className="mt-1"
                {...register("securityAssessmentStatus")}
              >
                {VENDOR_ASSESSMENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="lastAssessmentDate">Last Assessment Date</Label>
              <Input
                id="lastAssessmentDate"
                type="date"
                className="mt-1"
                {...register("lastAssessmentDate")}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-800">
              <input type="checkbox" className="h-4 w-4 rounded" {...register("encryptionEnabled")} />
              Encryption Confirmed
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-800">
              <input
                type="checkbox"
                className="h-4 w-4 rounded"
                {...register("accessControlEnabled")}
              />
              Access Controls Confirmed
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : editing ? "Save Changes" : "Create Vendor"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Vendor Detail & Risk Factor Modal */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.vendorName ?? "Vendor Details"}
        description={viewing?.category}
        maxWidthClass="max-w-2xl"
      >
        {viewing ? (
          <div className="space-y-5">
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="text-xs text-slate-500">Computed Vendor Risk Score</p>
                <p className="text-2xl font-bold text-slate-900">{viewing.riskScore} / 100</p>
              </div>
              <RiskBadge level={viewing.riskLevel} />
            </div>

            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <div>
                <span className="font-semibold text-slate-500">Services</span>
                <p className="mt-0.5 text-slate-900">{viewing.services}</p>
              </div>
              <div>
                <span className="font-semibold text-slate-500">Data-Sharing Purpose</span>
                <p className="mt-0.5 text-slate-900">{viewing.dataSharingPurpose}</p>
              </div>
              <div>
                <span className="font-semibold text-slate-500">Processing Location</span>
                <p className="mt-0.5 text-slate-900">{viewing.processingLocation}</p>
              </div>
              <div>
                <span className="font-semibold text-slate-500">Last Assessment</span>
                <p className="mt-0.5 text-slate-900">{formatDate(viewing.lastAssessmentDate)}</p>
              </div>
              <div className="sm:col-span-2">
                <span className="font-semibold text-slate-500">Personal Data Accessed</span>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {viewing.personalDataAccessed.map((item) => (
                    <Badge key={item} variant="info">
                      {item}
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
                  <div key={f.factor} className="rounded-lg border border-slate-200 p-3 text-xs">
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

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={saving}
        title="Delete Vendor Record"
        description={`Are you sure you want to delete "${deleting?.vendorName}"? Associated risk scores for linked data assets will be recalculated.`}
        confirmLabel="Delete Vendor"
      />
    </div>
  );
}
