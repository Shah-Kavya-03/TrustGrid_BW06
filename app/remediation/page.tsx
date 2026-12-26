"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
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
import { Modal } from "@/components/ui/dialog";
import { formatDate } from "@/lib/utils";
import type { RemediationActionDTO, RemediationStatus } from "@/types";

export default function RemediationPage() {
  const [items, setItems] = useState<RemediationActionDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusTab, setStatusTab] = useState<"All" | RemediationStatus>("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [newAction, setNewAction] = useState("");
  const [newRationale, setNewRationale] = useState("");
  const [newOwner, setNewOwner] = useState("");
  const [newPriority, setNewPriority] = useState<"Critical" | "High" | "Medium" | "Low">("Medium");
  const [newDue, setNewDue] = useState("");
  const [saving, setSaving] = useState(false);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusTab !== "All") params.set("status", statusTab);
      if (priorityFilter !== "All") params.set("priority", priorityFilter);
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/remediation?${params.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load remediation actions.");
      setItems(json.remediations || []);
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Could not load remediation actions.",
      });
    } finally {
      setLoading(false);
    }
  }, [statusTab, priorityFilter, search]);

  useEffect(() => {
    const t = setTimeout(loadItems, 160);
    return () => clearTimeout(t);
  }, [loadItems]);

  async function updateStatus(id: string, status: RemediationStatus) {
    setUpdatingId(id);
    setMessage(null);
    try {
      const res = await fetch(`/api/remediation/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update status.");
      setItems((prev) => prev.map((r) => (r.id === id ? json.remediation : r)));
      setMessage({ type: "success", text: `Remediation status updated to "${status}".` });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Status update failed.",
      });
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/remediation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionDescription: newAction,
          rationale: newRationale,
          assignedTo: newOwner,
          priority: newPriority,
          dueDate: newDue || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to add remediation action.");
      setAddOpen(false);
      setNewAction("");
      setNewRationale("");
      setNewOwner("");
      setNewDue("");
      setMessage({ type: "success", text: "Added custom remediation action." });
      await loadItems();
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Could not create action.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Remediation & Corrective Actions"
        description="Track actionable corrective steps generated from compliance assessment findings and manual follow-ups."
        actions={
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> Add Action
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

      {/* Tabs + Filters */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(["All", "Open", "In Progress", "Resolved"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusTab(tab)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  statusTab === tab
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="relative w-60">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search action or assignee..."
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="w-40">
              <Select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
                <option value="All">All Priorities</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <LoadingState message="Loading remediation workflow..." />
          ) : items.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No remediation actions match filters"
                description="Run a compliance assessment to auto-generate corrective recommendations or add a custom action."
              />
            </div>
          ) : (
            <div className="tg-scroll overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Corrective Action &amp; Rationale</th>
                    <th className="px-4 py-3">Reference</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Owner &amp; Target</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70 align-top">
                      <td className="max-w-md px-4 py-3.5">
                        <p className="text-xs font-semibold text-slate-900">
                          {item.actionDescription}
                        </p>
                        {item.rationale ? (
                          <p className="mt-1 text-[11px] text-slate-500">{item.rationale}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {item.finding?.requirement?.requirementCode ? (
                          <Badge variant="info">{item.finding.requirement.requirementCode}</Badge>
                        ) : (
                          <Badge variant="neutral">Manual</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <RiskBadge level={item.priority} />
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <p className="text-xs font-medium text-slate-800">{item.assignedTo}</p>
                        <p className="text-[11px] text-slate-500">
                          Due: {formatDate(item.dueDate)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <Select
                          className="h-8 w-36 text-xs"
                          disabled={updatingId === item.id}
                          value={item.status}
                          onChange={(e) =>
                            updateStatus(item.id, e.target.value as RemediationStatus)
                          }
                        >
                          <option value="Open">Open</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Resolved">Resolved</option>
                        </Select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Custom Remediation Action"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <Label htmlFor="newAction">Corrective Action Description *</Label>
            <Textarea
              id="newAction"
              required
              minLength={5}
              className="mt-1"
              value={newAction}
              onChange={(e) => setNewAction(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="newRationale">Why This Action Is Required</Label>
            <Textarea
              id="newRationale"
              className="mt-1"
              value={newRationale}
              onChange={(e) => setNewRationale(e.target.value)}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="newOwner">Responsible Owner *</Label>
              <Input
                id="newOwner"
                required
                className="mt-1"
                value={newOwner}
                onChange={(e) => setNewOwner(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="newPriority">Priority</Label>
              <Select
                id="newPriority"
                className="mt-1"
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as typeof newPriority)}
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="newDue">Target Date</Label>
              <Input
                id="newDue"
                type="date"
                className="mt-1"
                value={newDue}
                onChange={(e) => setNewDue(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button variant="outline" onClick={() => setAddOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Add Action"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
