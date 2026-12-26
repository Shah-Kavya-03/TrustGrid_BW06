# TrustGrid — Local Setup & Manual Vercel Deployment Guide

> **All commands below must be executed manually by the user.**

---

## 1. Local Windows Setup (SQLite — Recommended First)

### Prerequisites
- Node.js LTS (v18.18+ or v20 LTS recommended)
- PowerShell or Windows Terminal

### Step-by-Step Commands

Execute inside `c:\TrustGrid_BW06`:

1. **Create `.env` from template**
   ```powershell
   Copy-Item .env.example .env
   ```
   Verify `.env` contains:
   ```env
   DATABASE_URL="file:./dev.db"
   DEFAULT_ORGANIZATION_ID="org-apex-001"
   ```

2. **Install dependencies**
   ```powershell
   npm install
   ```

3. **Generate Prisma client & push database schema**
   ```powershell
   npx prisma generate
   npx prisma db push
   ```

4. **Seed synthetic demonstration data**
   ```powershell
   npm run db:seed
   ```
   Seeds `Apex Technologies Pvt. Ltd.`, 3 synthetic users, 17 regulatory requirements (DPDP Act 2023, DPDP Rules 2025, CERT-In Directions 2022), 3 vendors, 5 personal-data assets, baseline drift events, initial assessment snapshot, and remediation actions.

5. **Run TypeScript & test checks**
   ```powershell
   npm run typecheck
   npm test
   ```

6. **Start the local development server**
   ```powershell
   npm run dev
   ```
   Visit **http://localhost:3000** (redirects to `/dashboard`).

---

## 2. Optional: Switching to Supabase PostgreSQL Free Tier

1. Create a free project in Supabase and copy your pooled and direct PostgreSQL connection strings.
2. Open `prisma/schema.prisma` and change:
   ```prisma
   datasource db {
     provider  = "postgresql"
     url       = env("DATABASE_URL")
     directUrl = env("DIRECT_URL")
   }
   ```
3. Update `.env` with your Supabase connection URLs (never commit `.env`):
   ```env
   DATABASE_URL="postgresql://postgres.<REF>:<PASSWORD>@aws-0-<REGION>.pooler.supabase.com:6543/postgres?pgbouncer=true"
   DIRECT_URL="postgresql://postgres.<REF>:<PASSWORD>@aws-0-<REGION>.pooler.supabase.com:5432/postgres"
   ```
4. Apply schema & seed:
   ```powershell
   npx prisma generate
   npx prisma db push
   npm run db:seed
   ```
5. Review free-tier usage limits and enable Row Level Security (RLS) policies before storing any non-synthetic data. (`database/schema.sql` provides the equivalent SQL reference.)

---

## 3. Manual Vercel Deployment Instructions

> Ensure the application works locally **and** uses hosted PostgreSQL (e.g., Supabase) before deploying to Vercel, because SQLite files are ephemeral on serverless deployments.

1. Push the repository to GitHub manually (`git init`, `git add`, `git commit`, `git push`). Verify `.env` and `*.db` are ignored by `.gitignore`.
2. Sign in to Vercel and import your GitHub repository.
3. Configure project settings:
   - **Framework Preset:** Next.js
   - **Root Directory:** `./` (the repository root — no nested `frontend/` folder needed)
   - **Build Command:** `prisma generate && next build`
4. Add environment variables in **Vercel Project Settings → Environment Variables**:
   - `DATABASE_URL` (Supabase pooled connection string)
   - `DIRECT_URL` (Supabase direct connection string)
   - `DEFAULT_ORGANIZATION_ID` (`org-apex-001`)
   - `NEXT_PUBLIC_APP_NAME` (`TrustGrid`)
   - *(Do NOT expose any `SUPABASE_SERVICE_ROLE_KEY` with a `NEXT_PUBLIC_` prefix.)*
5. Run schema push and seed against the production database from your local machine once:
   ```powershell
   npx prisma db push
   npm run db:seed
   ```
6. Trigger deployment in Vercel.
7. Verify the live URL: dashboard loads, inventory/vendors load, running an assessment works, drift scan works, and PDF/CSV exports download.
