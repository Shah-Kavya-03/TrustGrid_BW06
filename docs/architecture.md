# TrustGrid — Architecture Documentation

## 1. High-Level Architecture

TrustGrid uses a clean, modular single-repository Next.js (App Router) architecture that keeps business logic strictly separated from UI components.

```mermaid
flowchart TD
    UI["Next.js App Router UI (Pages & Components)"] --> API["Next.js Route Handlers (app/api/*)"]
    API --> VAL["Zod Input Validation (lib/validation/schemas.ts)"]
    VAL --> SVC["Compliance Service Layer (services/complianceService.ts)"]
    SVC --> ENG["Deterministic Compliance Engine (compliance-engine/*)"]
    ENG --> RISK["Weighted Risk Scorer (riskScorer.ts)"]
    ENG --> ASSESS["Assessment Engine (assessmentEngine.ts)"]
    ENG --> DRIFT["Drift Detector (driftDetector.ts)"]
    ENG --> REC["Recommendation Engine (recommendationEngine.ts)"]
    SVC --> ORM["Prisma ORM (lib/database/prisma.ts)"]
    ORM --> DB[("SQLite (local default) / Supabase PostgreSQL")]
    UI --> PDF["Client-Side jsPDF Generator (lib/reports/pdfGenerator.ts)"]
    API --> CSV["RFC 4180 CSV Exporter (app/api/exports/[type])"]
    API -.-> OLLAMA["Optional Local Ollama (127.0.0.1:11434)"]
```

## 2. Directory Layout

```text
TrustGrid_BW06/
├── app/
│   ├── api/                  # REST API Route Handlers
│   ├── dashboard/            # Module 1: Dashboard
│   ├── inventory/            # Module 2: Personal Data Inventory
│   ├── vendors/              # Module 3: Vendor Management
│   ├── regulations/          # Module 4: Regulatory Knowledge Base
│   ├── assessments/          # Module 5: Compliance Assessment Engine
│   ├── risks/                # Module 6: Risk Analysis
│   ├── drift/                # Module 7: Drift Detection
│   ├── remediation/          # Module 8: Remediation Tracker
│   ├── reports/              # Module 9: Reports & Exports
│   ├── settings/             # Organization & Readiness Settings
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── compliance-engine/
│   ├── assessment/           # Deterministic rule evaluator
│   ├── drift/                # Change-based & simulated drift detector
│   ├── recommendations/      # Remediation & deterministic summary builder
│   └── risk/                 # Weighted 0–100 asset & vendor risk scorer
├── components/
│   ├── charts/               # Recharts dashboard & risk charts
│   ├── layout/               # Dark navy sidebar & responsive AppShell
│   └── ui/                   # Reusable accessible UI primitives & native <dialog>
├── database/
│   ├── schema.sql            # Reference PostgreSQL / Supabase schema
│   └── seed.sql              # Reference PostgreSQL / Supabase seed
├── docs/
│   ├── architecture.md
│   ├── regulatory-references.md
│   ├── setup.md
│   └── testing.md
├── lib/
│   ├── constants/            # Verified regulatory KB seed definitions
│   ├── database/             # Prisma client singleton
│   ├── reports/              # jsPDF report generator
│   ├── validation/           # Zod schemas & domain enums
│   ├── organization.ts       # Active organization scoping helper
│   └── utils.ts              # Safe CSV escaper, JSON parsing, formatting
├── prisma/
│   ├── schema.prisma         # Active Prisma schema (SQLite default)
│   └── seed.ts               # Synthetic seed script (Apex Technologies)
├── services/
│   └── complianceService.ts  # Orchestration & DTO mapping
├── tests/
│   └── compliance-engine.test.ts
├── types/
│   └── index.ts              # Shared TypeScript interfaces
├── .env.example
└── package.json
```

## 3. Security & Design Decisions

- **No Paid AI Dependency:** Core assessment, risk scoring, drift detection, remediation, and PDF/CSV reporting run 100% deterministically without external AI APIs.
- **Input Validation:** Every `POST`/`PATCH` route validates payloads using Zod (`lib/validation/schemas.ts`).
- **Parameterized Queries:** All database reads/writes go through Prisma ORM.
- **Organization Scoping:** Queries scope records via `organizationId` (`lib/organization.ts`). Ready for future multi-tenant Auth + Supabase Row Level Security (RLS).
- **CSV Formula Injection Mitigation:** `escapeCsvCell` prefixes leading `=`, `+`, `-`, `@`, `\t`, `\r` characters with `'`.
- **Safe Error Handling:** Database internals and stack traces are never returned to clients.
- **No Secret Exposure:** Only `NEXT_PUBLIC_APP_NAME` is prefixed for client exposure; database credentials and optional service-role keys stay strictly server-side.
- **Drift Scope Transparency:** Drift detection is explicitly documented as change-based / simulated baseline comparison inside the database (not live external infrastructure scanning).
