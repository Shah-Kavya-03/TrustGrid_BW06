import type { RiskLevel } from "@/types";

export interface AssetConfigSnapshot {
  id: string;
  assetName: string;
  encryptionEnabled: boolean;
  accessControlEnabled: boolean;
  loggingEnabled: boolean;
  logRetentionDays: number;
  expectedEncryption: boolean;
  expectedAccessControl: boolean;
  expectedLogging: boolean;
  expectedLogRetention: number;
}

export interface DetectedDriftItem {
  assetId: string;
  assetName: string;
  parameterName: string;
  previousValue: string;
  currentValue: string;
  severity: RiskLevel;
  recommendation: string;
}

function boolLabel(val: boolean): string {
  return val ? "Enabled" : "Disabled";
}

/**
 * Compares current asset configuration against its expected baseline configuration.
 * Change-based / simulated drift detection (not live external infrastructure scanning).
 */
export function detectBaselineDrift(asset: AssetConfigSnapshot): DetectedDriftItem[] {
  const drifts: DetectedDriftItem[] = [];

  if (asset.encryptionEnabled !== asset.expectedEncryption) {
    const regressed = asset.expectedEncryption && !asset.encryptionEnabled;
    drifts.push({
      assetId: asset.id,
      assetName: asset.assetName,
      parameterName: "Encryption",
      previousValue: boolLabel(asset.expectedEncryption),
      currentValue: boolLabel(asset.encryptionEnabled),
      severity: regressed ? "Critical" : "Low",
      recommendation: regressed
        ? "Re-enable encryption at rest and in transit immediately to restore DPDP Section 8(5) safeguard baseline."
        : "Update expected baseline to reflect newly enabled encryption control.",
    });
  }

  if (asset.accessControlEnabled !== asset.expectedAccessControl) {
    const regressed = asset.expectedAccessControl && !asset.accessControlEnabled;
    drifts.push({
      assetId: asset.id,
      assetName: asset.assetName,
      parameterName: "Access Control",
      previousValue: boolLabel(asset.expectedAccessControl),
      currentValue: boolLabel(asset.accessControlEnabled),
      severity: regressed ? "High" : "Low",
      recommendation: regressed
        ? "Restore role-based access control (RBAC) and least-privilege policies immediately."
        : "Update expected baseline to reflect newly enabled access control.",
    });
  }

  if (asset.loggingEnabled !== asset.expectedLogging) {
    const regressed = asset.expectedLogging && !asset.loggingEnabled;
    drifts.push({
      assetId: asset.id,
      assetName: asset.assetName,
      parameterName: "Logging",
      previousValue: boolLabel(asset.expectedLogging),
      currentValue: boolLabel(asset.loggingEnabled),
      severity: regressed ? "High" : "Low",
      recommendation: regressed
        ? "Re-enable ICT audit logging to maintain CERT-In 180-day forensic retention and DPDP Rule 6 visibility."
        : "Update expected baseline to reflect newly enabled audit logging.",
    });
  }

  if (asset.logRetentionDays < asset.expectedLogRetention) {
    const belowCertIn = asset.logRetentionDays < 180;
    drifts.push({
      assetId: asset.id,
      assetName: asset.assetName,
      parameterName: "Log Retention Days",
      previousValue: `${asset.expectedLogRetention} days`,
      currentValue: `${asset.logRetentionDays} days`,
      severity: belowCertIn ? "High" : "Medium",
      recommendation: belowCertIn
        ? "Restore log retention to at least 180 days (rolling) in Indian jurisdiction per CERT-In Directions, 2022."
        : `Restore log retention to the expected ${asset.expectedLogRetention}-day organizational baseline.`,
    });
  }

  return drifts;
}

/**
 * Compares two snapshots directly (before vs after an asset edit or simulated change).
 */
export function detectConfigChangeDrift(
  assetId: string,
  assetName: string,
  before: {
    encryptionEnabled: boolean;
    accessControlEnabled: boolean;
    loggingEnabled: boolean;
    logRetentionDays: number;
  },
  after: {
    encryptionEnabled: boolean;
    accessControlEnabled: boolean;
    loggingEnabled: boolean;
    logRetentionDays: number;
  }
): DetectedDriftItem[] {
  const drifts: DetectedDriftItem[] = [];

  if (before.encryptionEnabled !== after.encryptionEnabled) {
    const regressed = before.encryptionEnabled && !after.encryptionEnabled;
    drifts.push({
      assetId,
      assetName,
      parameterName: "Encryption",
      previousValue: boolLabel(before.encryptionEnabled),
      currentValue: boolLabel(after.encryptionEnabled),
      severity: regressed ? "Critical" : "Low",
      recommendation: regressed
        ? "Encryption was disabled. Verify authorization and re-enable encryption immediately."
        : "Encryption was enabled. Confirm key-management rotation schedule and update evidence.",
    });
  }

  if (before.accessControlEnabled !== after.accessControlEnabled) {
    const regressed = before.accessControlEnabled && !after.accessControlEnabled;
    drifts.push({
      assetId,
      assetName,
      parameterName: "Access Control",
      previousValue: boolLabel(before.accessControlEnabled),
      currentValue: boolLabel(after.accessControlEnabled),
      severity: regressed ? "High" : "Low",
      recommendation: regressed
        ? "Access control was disabled. Restore RBAC enforcement and review recent access logs."
        : "Access control was enabled. Validate role permissions match least-privilege requirements.",
    });
  }

  if (before.loggingEnabled !== after.loggingEnabled) {
    const regressed = before.loggingEnabled && !after.loggingEnabled;
    drifts.push({
      assetId,
      assetName,
      parameterName: "Logging",
      previousValue: boolLabel(before.loggingEnabled),
      currentValue: boolLabel(after.loggingEnabled),
      severity: regressed ? "High" : "Low",
      recommendation: regressed
        ? "Audit logging was disabled. Re-enable logging to protect CERT-In 180-day log continuity."
        : "Audit logging was enabled. Verify logs ship to immutable storage within Indian jurisdiction.",
    });
  }

  if (before.logRetentionDays !== after.logRetentionDays) {
    const reduced = after.logRetentionDays < before.logRetentionDays;
    drifts.push({
      assetId,
      assetName,
      parameterName: "Log Retention Days",
      previousValue: `${before.logRetentionDays} days`,
      currentValue: `${after.logRetentionDays} days`,
      severity: reduced && after.logRetentionDays < 180 ? "High" : reduced ? "Medium" : "Low",
      recommendation:
        reduced && after.logRetentionDays < 180
          ? "Log retention dropped below the 180-day CERT-In baseline. Restore retention to >= 180 days."
          : "Verify updated log retention policy aligns with CERT-In (180d) and DPDP Rule 6 (365d target).",
    });
  }

  return drifts;
}
