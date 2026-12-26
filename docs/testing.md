# TrustGrid — Testing & Verification Guide

## 1. Automated Verification Commands (Manual Execution)

Run inside `c:\TrustGrid_BW06`:

```powershell
npm run typecheck
npm test
npm run lint
npm run build
```

What `npm test` (`tests/compliance-engine.test.ts`) validates:
- Risk threshold classification bands (`0–24 Low`, `25–49 Medium`, `50–74 High`, `75–100 Critical`)
- Deterministic asset risk scoring (identical inputs produce identical results; missing safeguards elevate risk)
- Vendor risk scoring (DPA & encryption gap penalties)
- Configuration drift detection (both baseline comparison and before/after config change comparison)
- Deterministic compliance assessment reproducibility across all 3 regulatory frameworks
- CSV RFC 4180 escaping & spreadsheet formula-injection neutralization

---

## 2. End-to-End Manual Functional Checklist

Verify each flow locally at `http://localhost:3000`:

- [ ] Application starts cleanly via `npm run dev` with zero terminal or browser console errors.
- [ ] **Dashboard (`/dashboard`)**: KPIs, framework bar chart, risk distribution donut chart, findings table, remediation activity, and drift events all populate from real database records.
- [ ] **Data Inventory (`/inventory`)**:
  - [ ] Search and category/risk/encryption filters update rows correctly.
  - [ ] **Add Asset** persists a new record to the database and survives page refresh.
  - [ ] **View Asset** displays weighted risk factors and field tags.
  - [ ] **Edit Asset** updates the record; disabling encryption/ACL/logging creates a new drift event automatically.
  - [ ] **Delete Asset** prompts confirmation and removes the record permanently.
- [ ] **Vendor Management (`/vendors`)**:
  - [ ] Add, view risk breakdown, edit, filter, search, and delete work and persist after refresh.
- [ ] **Regulatory Knowledge Base (`/regulations`)**:
  - [ ] DPDP Act 2023, DPDP Rules 2025, and CERT-In Directions 2022 entries load with expandable details and working official source URLs.
- [ ] **Compliance Assessment (`/assessments`)**:
  - [ ] Clicking **Run New Assessment** generates a new named snapshot, computes framework scores deterministically, creates findings, and preserves existing user-updated remediation statuses.
  - [ ] Re-running with identical data produces the **exact same score**.
- [ ] **Risk Analysis (`/risks`)**:
  - [ ] Bar charts and factor breakdowns render for all assets and vendors with thresholds disclaimer visible.
- [ ] **Drift Detection (`/drift`)**:
  - [ ] **Detect Drift (Baseline Scan)** scans assets against baselines without duplicating open events.
  - [ ] **Simulate Config Change** updates an asset parameter and logs a drift event.
  - [ ] **Restore Baseline** reverts the asset parameter, recomputes risk score, and resolves the event.
- [ ] **Remediation (`/remediation`)**:
  - [ ] Inline status dropdown persists `Open` → `In Progress` → `Resolved` across refresh.
  - [ ] Adding a custom remediation action persists and appears in the table.
- [ ] **Reports & Exports (`/reports`)**:
  - [ ] **Download PDF Report** downloads a multi-page PDF containing all 11 required sections.
  - [ ] All 4 **CSV Exports** (Inventory, Vendors, Findings, Remediation) download valid CSV files.
  - [ ] **Executive Summary (Ollama / Rules)** works cleanly whether Ollama is running or not.
- [ ] **Settings (`/settings`)**:
  - [ ] Updating DPO / CERT-In PoC / Breach Notification SOP persists and changes assessment results on re-run.
