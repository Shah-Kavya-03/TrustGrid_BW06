# TrustGrid — DPDP & CERT-In Compliance and Risk Readiness Platform

**TrustGrid** is a full-stack, rule-based compliance and risk-readiness platform built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Prisma ORM**, **Supabase PostgreSQL**, and **Recharts** for assessing organizational readiness against:

- **Live Deployment:** [https://trustgrid-sable.vercel.app](https://trustgrid-sable.vercel.app)

1. **Digital Personal Data Protection (DPDP) Act, 2023**
2. **Digital Personal Data Protection Rules, 2025** (*Notification No. G.S.R. 846(E)*, 13 Nov 2025 — phased commencement)
3. **CERT-In Directions, 2022** (*No. 20(3)/2022-CERT-In*, 28 Apr 2022)

> **Disclaimer:** TrustGrid uses deterministic demonstration rule mappings derived from official government references. It does not constitute legal advice or regulatory certification. Risk thresholds (0–24 Low, 25–49 Medium, 50–74 High, 75–100 Critical) are platform-defined demonstration scores.

---

## Core Modules

| Module | Route | Description |
|---|---|---|
| **Dashboard** | `/dashboard` | Live DB metrics, Recharts framework & risk charts, recent findings, remediation activity, drift changes, quick actions |
| **Personal Data Inventory** | `/inventory` | Full CRUD, search/filter, safeguard flags, explainable risk score modal, delete confirmation |
| **Data Flow Map** | `/data-flow` | Interactive topology linking Personal Data Assets → Third-Party Vendors → Storage Regions with cross-border & control-gap highlights |
| **Vendor Management** | `/vendors` | Full CRUD, DPA/contract tracking, assessment status, cross-border flag, weighted vendor risk score |
| **Regulatory Knowledge Base** | `/regulations` | Traceable DPDP Act 2023, DPDP Rules 2025 & CERT-In Directions 2022 entries with official source links |
| **Compliance Assessment Engine** | `/assessments` | Deterministic, reproducible rule evaluation generating snapshots, findings, and auto-remediations |
| **Risk Analysis** | `/risks` | Weighted 0–100 scoring breakdown for every data asset and vendor with comparison charts |
| **Configuration Drift Detection** | `/drift` | Change-based / simulated safeguard drift detection, baseline scan, simulate change, restore baseline |
| **Remediation Tracker** | `/remediation` | Actionable corrective workflow linked to findings with inline status updates (`Open`, `In Progress`, `Resolved`) |
| **Reports & Exports** | `/reports` | Live 11-section report preview, downloadable **PDF report** (`jsPDF`), 4 **CSV exports**, optional **Local Ollama** executive summary |
| **Settings** | `/settings` | Organization profile, DPO/grievance contacts, CERT-In PoC, readiness controls, optional Ollama settings |

---

## Quick Start (Local Windows Setup)

> The commands below must be executed **manually** in PowerShell or Command Prompt inside `c:\TrustGrid_BW06`.

1. **Copy environment template:**
   ```powershell
   Copy-Item .env.example .env
   ```
2. **Install dependencies:**
   ```powershell
   npm install
   ```
3. **Generate Prisma client & create local SQLite database schema:**
   ```powershell
   npx prisma generate
   npx prisma db push
   ```
4. **Seed synthetic demonstration data (`Apex Technologies Pvt. Ltd.`):**
   ```powershell
   npm run db:seed
   ```
5. **Start the local development server:**
   ```powershell
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

See [docs/setup.md](docs/setup.md) for detailed instructions, troubleshooting, Supabase PostgreSQL switching, and Vercel deployment steps.

---

## Documentation Index

- [docs/architecture.md](docs/architecture.md) — Modular system architecture, database schema, and risk/assessment logic
- [docs/setup.md](docs/setup.md) — Complete local Windows setup and manual Vercel deployment instructions
- [docs/regulatory-references.md](docs/regulatory-references.md) — Traceable DPDP Act 2023, DPDP Rules 2025, and CERT-In Directions 2022 citations
- [docs/testing.md](docs/testing.md) — Automated tests and end-to-end manual verification checklist

---

## 8-Hour Hackathon Timeline

| Time | Priority |
|---|---|
| 0–30 min | Project setup, dependencies, database |
| 30–90 min | UI layout, sidebar, dashboard |
| 90–150 min | Inventory and vendor modules |
| 150–240 min | Regulatory mapping and assessment engine |
| 240–300 min | Risk scoring and drift detection |
| 300–330 min | Remediation and PDF reports |
| 330–360 min | Seed data and integration |
| 360–420 min | Testing, bug fixing, UI refinement |
| 420–480 min | Final application verification, code cleanup, documentation, and deployment-readiness checks |
