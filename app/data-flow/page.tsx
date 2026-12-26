"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Database,
  Globe2,
  Lock,
  LockOpen,
  Network,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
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
import type { DataAssetDTO, VendorDTO } from "@/types";

type SelectedNode =
  | { kind: "asset"; data: DataAssetDTO }
  | { kind: "vendor"; data: VendorDTO }
  | { kind: "location"; name: string; isIndia: boolean; assets: DataAssetDTO[]; vendors: VendorDTO[] }
  | null;

function isIndiaLocation(location: string): boolean {
  const lower = location.toLowerCase();
  return (
    lower.includes("india") ||
    lower.includes("mumbai") ||
    lower.includes("hyderabad") ||
    lower.includes("ap-south") ||
    lower.includes("chennai") ||
    lower.includes("bengaluru") ||
    lower.includes("delhi") ||
    lower.includes("pune")
  );
}

export default function DataFlowPage() {
  const [assets, setAssets] = useState<DataAssetDTO[]>([]);
  const [vendors, setVendors] = useState<VendorDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<SelectedNode>(null);
  const [highlightCrossBorder, setHighlightCrossBorder] = useState(false);

  const loadFlow = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const assetsRes = await fetch("/api/assets", { cache: "no-store" });
      const assetsJson = await assetsRes.json();
      if (!assetsRes.ok) throw new Error(assetsJson.error || "Failed to load assets.");

      const vendorsRes = await fetch("/api/vendors", { cache: "no-store" });
      const vendorsJson = await vendorsRes.json();
      if (!vendorsRes.ok) throw new Error(vendorsJson.error || "Failed to load vendors.");

      const loadedAssets: DataAssetDTO[] = assetsJson.assets || [];
      const loadedVendors: VendorDTO[] = vendorsJson.vendors || [];
      setAssets(loadedAssets);
      setVendors(loadedVendors);
      if (loadedAssets[0]) {
        setSelected((prev) => prev ?? { kind: "asset", data: loadedAssets[0] });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load data flow.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFlow();
  }, [loadFlow]);

  const vendorById = useMemo(
    () => new Map(vendors.map((v) => [v.id, v])),
    [vendors]
  );

  // Build unique storage / processing regions
  const locations = useMemo(() => {
    const map = new Map<
      string,
      { name: string; isIndia: boolean; assets: DataAssetDTO[]; vendors: VendorDTO[] }
    >();
    const add = (rawName: string) => {
      const key = rawName.trim() || "Unspecified";
      if (!map.has(key)) {
        map.set(key, { name: key, isIndia: isIndiaLocation(key), assets: [], vendors: [] });
      }
      return map.get(key)!;
    };
    for (const a of assets) add(a.storageLocation).assets.push(a);
    for (const v of vendors) add(v.processingLocation).vendors.push(v);
    return Array.from(map.values()).sort((a, b) => Number(a.isIndia) - Number(b.isIndia));
  }, [assets, vendors]);

  // Compute flow edges for summary metrics and SVG visualization
  const assetVendorEdges = useMemo(() => {
    const edges: Array<{
      asset: DataAssetDTO;
      vendor: VendorDTO;
      highRisk: boolean;
      crossBorder: boolean;
    }> = [];
    for (const a of assets) {
      for (const vid of a.linkedVendorIds) {
        const v = vendorById.get(vid);
        if (!v) continue;
        edges.push({
          asset: a,
          vendor: v,
          highRisk:
            !a.encryptionEnabled ||
            !v.encryptionEnabled ||
            v.contractStatus === "Active - No DPA" ||
            v.contractStatus === "Expired" ||
            v.contractStatus === "Missing",
          crossBorder: !isIndiaLocation(v.processingLocation),
        });
      }
    }
    return edges;
  }, [assets, vendorById]);

  const crossBorderCount =
    assets.filter((a) => !isIndiaLocation(a.storageLocation)).length +
    vendors.filter((v) => !isIndiaLocation(v.processingLocation)).length;
  const unencryptedLinks = assetVendorEdges.filter((e) => e.highRisk).length;

  // Dynamic SVG coordinates for clean desktop diagram
  const svgWidth = 900;
  const rowGap = 92;
  const topPad = 56;
  const maxNodes = Math.max(assets.length, vendors.length, locations.length, 1);
  const svgHeight = Math.max(360, topPad + maxNodes * rowGap + 30);

  const yPos = (idx: number, count: number) => {
    if (count <= 1) return svgHeight / 2;
    const usable = svgHeight - topPad - 40;
    return topPad + (idx * usable) / (count - 1);
  };

  const assetY = new Map(assets.map((a, idx) => [a.id, yPos(idx, assets.length)]));
  const vendorY = new Map(vendors.map((v, idx) => [v.id, yPos(idx, vendors.length)]));
  const locY = new Map(locations.map((l, idx) => [l.name, yPos(idx, locations.length)]));

  const xAsset = 15;
  const xVendor = 335;
  const xLoc = 655;
  const boxW = 230;
  const boxH = 62;

  const isEdgeSelected = (assetId: string, vendorId?: string, locName?: string) => {
    if (!selected) return false;
    if (selected.kind === "asset") return selected.data.id === assetId;
    if (selected.kind === "vendor") return vendorId === selected.data.id;
    if (selected.kind === "location") return locName === selected.name;
    return false;
  };

  if (loading) {
    return <LoadingState message="Building live personal-data flow map..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Personal Data Flow Map"
        description="Interactive end-to-end visualization connecting Personal Data Assets → Third-Party Processors → Storage Locations."
        actions={
          <>
            <Button
              variant={highlightCrossBorder ? "destructive" : "outline"}
              size="sm"
              onClick={() => setHighlightCrossBorder((prev) => !prev)}
            >
              <Globe2 className="h-4 w-4" />
              {highlightCrossBorder ? "Showing Cross-Border Only" : "Highlight Cross-Border"}
            </Button>
            <Button variant="outline" size="sm" onClick={loadFlow}>
              <RefreshCw className="h-4 w-4" /> Refresh
            </Button>
          </>
        }
      />

      {error ? <AlertBanner type="error" message={error} onDismiss={() => setError(null)} /> : null}

      {/* Flow KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <span className="text-xs font-medium text-slate-500">Data Assets Mapped</span>
            <p className="mt-1 text-2xl font-bold text-slate-900">{assets.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <span className="text-xs font-medium text-slate-500">Active Processor Flows</span>
            <p className="mt-1 text-2xl font-bold text-slate-900">{assetVendorEdges.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <span className="text-xs font-medium text-amber-700">Cross-Border Nodes</span>
            <p className="mt-1 text-2xl font-bold text-amber-800">{crossBorderCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <span className="text-xs font-medium text-red-600">High-Risk / Unencrypted Flows</span>
            <p className="mt-1 text-2xl font-bold text-red-700">{unencryptedLinks}</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Map + Inspector */}
      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 pb-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Network className="h-4 w-4 text-blue-600" />
                Live Data Flow Topology
              </CardTitle>
              <CardDescription>
                Click any asset, vendor, or storage region node to inspect safeguards and flow risks.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="h-0.5 w-4 bg-blue-500 inline-block" /> Protected
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-0.5 w-4 border-t-2 border-dashed border-amber-500 inline-block" /> Cross-Border
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-0.5 w-4 border-t-2 border-dashed border-red-500 inline-block" /> Control / DPA Gap
              </span>
            </div>
          </CardHeader>
          <CardContent className="tg-scroll overflow-x-auto pt-2">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="w-full min-w-[780px] select-none"
              role="img"
              aria-label="Personal Data Flow Map"
            >
              {/* Column Labels */}
              <text x={xAsset + boxW / 2} y={24} textAnchor="middle" className="fill-slate-500 text-[11px] font-semibold uppercase">
                1. Personal Data Assets
              </text>
              <text x={xVendor + boxW / 2} y={24} textAnchor="middle" className="fill-slate-500 text-[11px] font-semibold uppercase">
                2. Third-Party Vendors
              </text>
              <text x={xLoc + boxW / 2} y={24} textAnchor="middle" className="fill-slate-500 text-[11px] font-semibold uppercase">
                3. Storage &amp; Regions
              </text>

              {/* Edges: Asset -> Vendor */}
              {assetVendorEdges.map((edge) => {
                const y1 = assetY.get(edge.asset.id) ?? 0;
                const y2 = vendorY.get(edge.vendor.id) ?? 0;
                const sx = xAsset + boxW;
                const ex = xVendor;
                const mx = (sx + ex) / 2;
                const active = isEdgeSelected(edge.asset.id, edge.vendor.id);
                const dimmed = highlightCrossBorder && !edge.crossBorder;
                const stroke = edge.highRisk
                  ? "#ef4444"
                  : edge.crossBorder
                  ? "#f59e0b"
                  : "#3b82f6";

                return (
                  <path
                    key={`${edge.asset.id}-${edge.vendor.id}`}
                    d={`M ${sx} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${ex} ${y2}`}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={active ? 3 : 2}
                    strokeDasharray={edge.highRisk || edge.crossBorder ? "6 4" : undefined}
                    opacity={dimmed ? 0.15 : active ? 1 : 0.65}
                  />
                );
              })}

              {/* Edges: Vendor -> Processing Location */}
              {vendors.map((v) => {
                const y1 = vendorY.get(v.id) ?? 0;
                const y2 = locY.get(v.processingLocation) ?? 0;
                const sx = xVendor + boxW;
                const ex = xLoc;
                const mx = (sx + ex) / 2;
                const cross = !isIndiaLocation(v.processingLocation);
                const risk = !v.encryptionEnabled || v.contractStatus === "Active - No DPA";
                const active = isEdgeSelected("", v.id, v.processingLocation);
                const dimmed = highlightCrossBorder && !cross;
                const stroke = risk ? "#ef4444" : cross ? "#f59e0b" : "#0ea5e9";

                return (
                  <path
                    key={`vloc-${v.id}`}
                    d={`M ${sx} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${ex} ${y2}`}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={active ? 3 : 2}
                    strokeDasharray={risk || cross ? "6 4" : undefined}
                    opacity={dimmed ? 0.15 : active ? 1 : 0.65}
                  />
                );
              })}

              {/* Direct Edges: Assets without vendors -> Storage Location */}
              {assets
                .filter((a) => a.linkedVendorIds.length === 0)
                .map((a) => {
                  const y1 = assetY.get(a.id) ?? 0;
                  const y2 = locY.get(a.storageLocation) ?? 0;
                  const sx = xAsset + boxW;
                  const ex = xLoc;
                  const cross = !isIndiaLocation(a.storageLocation);
                  const dimmed = highlightCrossBorder && !cross;
                  const stroke = !a.encryptionEnabled
                    ? "#ef4444"
                    : cross
                    ? "#f59e0b"
                    : "#94a3b8";

                  return (
                    <path
                      key={`direct-${a.id}`}
                      d={`M ${sx} ${y1} C ${sx + 180} ${y1}, ${ex - 180} ${y2}, ${ex} ${y2}`}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={1.6}
                      strokeDasharray="4 4"
                      opacity={dimmed ? 0.12 : 0.55}
                    />
                  );
                })}

              {/* Asset Nodes */}
              {assets.map((a) => {
                const y = (assetY.get(a.id) ?? 0) - boxH / 2;
                const isSel = selected?.kind === "asset" && selected.data.id === a.id;
                const borderColor = isSel
                  ? "#2563eb"
                  : a.riskLevel === "Critical"
                  ? "#ef4444"
                  : a.riskLevel === "High"
                  ? "#f97316"
                  : "#cbd5e1";

                return (
                  <g
                    key={a.id}
                    className="cursor-pointer"
                    onClick={() => setSelected({ kind: "asset", data: a })}
                  >
                    <rect
                      x={xAsset}
                      y={y}
                      width={boxW}
                      height={boxH}
                      rx={10}
                      fill={isSel ? "#eff6ff" : "#ffffff"}
                      stroke={borderColor}
                      strokeWidth={isSel ? 2.5 : 1.5}
                    />
                    <text x={xAsset + 12} y={y + 23} className="fill-slate-900 text-[12px] font-semibold">
                      {a.assetName.length > 26 ? `${a.assetName.slice(0, 24)}…` : a.assetName}
                    </text>
                    <text x={xAsset + 12} y={y + 42} className="fill-slate-500 text-[10px]">
                      {a.department} · {a.dataFields.length} fields · {a.encryptionEnabled ? "Enc On" : "Enc Off"}
                    </text>
                  </g>
                );
              })}

              {/* Vendor Nodes */}
              {vendors.map((v) => {
                const y = (vendorY.get(v.id) ?? 0) - boxH / 2;
                const isSel = selected?.kind === "vendor" && selected.data.id === v.id;
                const borderColor = isSel
                  ? "#2563eb"
                  : v.riskLevel === "Critical"
                  ? "#ef4444"
                  : v.riskLevel === "High"
                  ? "#f97316"
                  : "#cbd5e1";

                return (
                  <g
                    key={v.id}
                    className="cursor-pointer"
                    onClick={() => setSelected({ kind: "vendor", data: v })}
                  >
                    <rect
                      x={xVendor}
                      y={y}
                      width={boxW}
                      height={boxH}
                      rx={10}
                      fill={isSel ? "#eff6ff" : "#f8fafc"}
                      stroke={borderColor}
                      strokeWidth={isSel ? 2.5 : 1.5}
                    />
                    <text x={xVendor + 12} y={y + 23} className="fill-slate-900 text-[12px] font-semibold">
                      {v.vendorName.length > 26 ? `${v.vendorName.slice(0, 24)}…` : v.vendorName}
                    </text>
                    <text x={xVendor + 12} y={y + 42} className="fill-slate-500 text-[10px]">
                      {v.contractStatus} · Risk {v.riskScore}
                    </text>
                  </g>
                );
              })}

              {/* Location Nodes */}
              {locations.map((loc) => {
                const y = (locY.get(loc.name) ?? 0) - boxH / 2;
                const isSel = selected?.kind === "location" && selected.name === loc.name;
                const borderColor = isSel
                  ? "#2563eb"
                  : loc.isIndia
                  ? "#10b981"
                  : "#f59e0b";
                const dimmed = highlightCrossBorder && loc.isIndia;

                return (
                  <g
                    key={loc.name}
                    className="cursor-pointer"
                    opacity={dimmed ? 0.3 : 1}
                    onClick={() => setSelected({ kind: "location", ...loc })}
                  >
                    <rect
                      x={xLoc}
                      y={y}
                      width={boxW}
                      height={boxH}
                      rx={10}
                      fill={isSel ? "#eff6ff" : loc.isIndia ? "#f0fdf4" : "#fffbeb"}
                      stroke={borderColor}
                      strokeWidth={isSel ? 2.5 : 1.5}
                    />
                    <text x={xLoc + 12} y={y + 23} className="fill-slate-900 text-[12px] font-semibold">
                      {loc.name.length > 26 ? `${loc.name.slice(0, 24)}…` : loc.name}
                    </text>
                    <text x={xLoc + 12} y={y + 42} className={loc.isIndia ? "fill-emerald-700 text-[10px]" : "fill-amber-800 text-[10px]"}>
                      {loc.isIndia ? "India Jurisdiction" : "Cross-Border Review"} · {loc.assets.length + loc.vendors.length} node(s)
                    </text>
                  </g>
                );
              })}
            </svg>
          </CardContent>
        </Card>

        {/* Inspector Panel */}
        <Card>
          <CardHeader>
            <CardTitle>Node Inspector</CardTitle>
            <CardDescription>
              Details and regulatory safeguard posture for the selected flow node
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            {!selected ? (
              <p className="py-10 text-center text-slate-500">
                Select any node in the data flow diagram to inspect details.
              </p>
            ) : selected.kind === "asset" ? (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge variant="info">
                      <Database className="mr-1 h-3 w-3" /> Data Asset
                    </Badge>
                    <h3 className="mt-2 text-sm font-bold text-slate-900">
                      {selected.data.assetName}
                    </h3>
                    <p className="text-slate-500">{selected.data.department}</p>
                  </div>
                  <RiskBadge level={selected.data.riskLevel} score={selected.data.riskScore} />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <Badge variant={selected.data.encryptionEnabled ? "success" : "critical"}>
                    {selected.data.encryptionEnabled ? (
                      <Lock className="mr-1 h-3 w-3" />
                    ) : (
                      <LockOpen className="mr-1 h-3 w-3" />
                    )}
                    Encryption {selected.data.encryptionEnabled ? "On" : "Off"}
                  </Badge>
                  <Badge variant={selected.data.accessControlEnabled ? "success" : "danger"}>
                    ACL {selected.data.accessControlEnabled ? "On" : "Off"}
                  </Badge>
                  <Badge variant={selected.data.loggingEnabled ? "success" : "warning"}>
                    Log {selected.data.loggingEnabled ? `${selected.data.logRetentionDays}d` : "Off"}
                  </Badge>
                </div>

                <div>
                  <span className="font-semibold text-slate-500">Fields Collected</span>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {selected.data.dataFields.map((f) => (
                      <Badge key={f} variant="neutral">
                        {f}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="font-semibold text-slate-500">Storage Location</span>
                  <p className="mt-0.5 text-slate-800">{selected.data.storageLocation}</p>
                </div>

                <div>
                  <span className="font-semibold text-slate-500">Linked Vendors</span>
                  {selected.data.linkedVendorIds.length === 0 ? (
                    <p className="mt-0.5 text-slate-500">No external vendors linked.</p>
                  ) : (
                    <ul className="mt-1 space-y-1">
                      {selected.data.linkedVendorIds.map((vid) => {
                        const v = vendorById.get(vid);
                        return v ? (
                          <li key={vid} className="flex items-center justify-between rounded bg-slate-50 px-2.5 py-1.5">
                            <span className="font-medium text-slate-800">{v.vendorName}</span>
                            <RiskBadge level={v.riskLevel} />
                          </li>
                        ) : null;
                      })}
                    </ul>
                  )}
                </div>

                <Link
                  href="/inventory"
                  className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700"
                >
                  Open in Data Inventory <ArrowRight className="h-3 w-3" />
                </Link>
              </>
            ) : selected.kind === "vendor" ? (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge variant="neutral">
                      <Building2 className="mr-1 h-3 w-3" /> Processor
                    </Badge>
                    <h3 className="mt-2 text-sm font-bold text-slate-900">
                      {selected.data.vendorName}
                    </h3>
                    <p className="text-slate-500">{selected.data.category}</p>
                  </div>
                  <RiskBadge level={selected.data.riskLevel} score={selected.data.riskScore} />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Contract / DPA</span>
                    <span className="font-medium text-slate-900">{selected.data.contractStatus}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Assessment</span>
                    <StatusBadge status={selected.data.securityAssessmentStatus} />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Location</span>
                    <span className="font-medium text-slate-900">
                      {selected.data.processingLocation}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="font-semibold text-slate-500">Personal Data Accessed</span>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {selected.data.personalDataAccessed.map((f) => (
                      <Badge key={f} variant="neutral">
                        {f}
                      </Badge>
                    ))}
                  </div>
                </div>

                <Link
                  href="/vendors"
                  className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700"
                >
                  Open in Vendor Management <ArrowRight className="h-3 w-3" />
                </Link>
              </>
            ) : (
              <>
                <Badge variant={selected.isIndia ? "success" : "warning"}>
                  <Globe2 className="mr-1 h-3 w-3" />
                  {selected.isIndia ? "India Jurisdiction" : "Cross-Border Region"}
                </Badge>
                <h3 className="text-sm font-bold text-slate-900">{selected.name}</h3>
                {!selected.isIndia ? (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                    <p>
                      Cross-border storage/processing requires legal review under DPDP Act
                      restrictions and CERT-In 180-day log accessibility obligations.
                    </p>
                  </div>
                ) : (
                  <p className="text-slate-600">
                    Located within Indian jurisdiction, supporting CERT-In local log retention
                    readiness.
                  </p>
                )}

                {selected.assets.length > 0 ? (
                  <div>
                    <span className="font-semibold text-slate-500">Assets Stored Here</span>
                    <ul className="mt-1 space-y-1">
                      {selected.assets.map((a) => (
                        <li key={a.id} className="rounded bg-slate-50 px-2.5 py-1.5 font-medium text-slate-800">
                          {a.assetName}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {selected.vendors.length > 0 ? (
                  <div>
                    <span className="font-semibold text-slate-500">Vendors Processing Here</span>
                    <ul className="mt-1 space-y-1">
                      {selected.vendors.map((v) => (
                        <li key={v.id} className="rounded bg-slate-50 px-2.5 py-1.5 font-medium text-slate-800">
                          {v.vendorName}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
