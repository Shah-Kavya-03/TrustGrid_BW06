-- =============================================================================
-- TrustGrid — Reference PostgreSQL / Supabase Schema
-- Mirrors prisma/schema.prisma for Supabase Free Tier hosting.
-- For local SQLite MVP execution, use `npx prisma db push` instead.
-- =============================================================================

CREATE TABLE IF NOT EXISTS organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  industry TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'India',
  dpo_name TEXT NOT NULL DEFAULT '',
  dpo_email TEXT NOT NULL DEFAULT '',
  grievance_officer_contact TEXT NOT NULL DEFAULT '',
  cert_in_poc_email TEXT NOT NULL DEFAULT '',
  ntp_sync_configured BOOLEAN NOT NULL DEFAULT TRUE,
  incident_response_plan BOOLEAN NOT NULL DEFAULT TRUE,
  privacy_notice_published BOOLEAN NOT NULL DEFAULT TRUE,
  breach_notification_sop BOOLEAN NOT NULL DEFAULT FALSE,
  grievance_portal_active BOOLEAN NOT NULL DEFAULT TRUE,
  ollama_base_url TEXT NOT NULL DEFAULT 'http://127.0.0.1:11434',
  ollama_model TEXT NOT NULL DEFAULT 'llama3.2',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'Compliance Analyst',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_org ON users(organization_id);

CREATE TABLE IF NOT EXISTS data_assets (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  asset_name TEXT NOT NULL,
  description TEXT NOT NULL,
  department TEXT NOT NULL,
  data_category TEXT NOT NULL,
  data_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  processing_purpose TEXT NOT NULL,
  collection_method TEXT NOT NULL DEFAULT 'Web Form',
  storage_location TEXT NOT NULL,
  retention_period TEXT NOT NULL,
  retention_months INTEGER NOT NULL DEFAULT 36,
  log_retention_days INTEGER NOT NULL DEFAULT 180,
  estimated_records INTEGER NOT NULL DEFAULT 1000,
  data_owner TEXT NOT NULL,
  third_party_sharing BOOLEAN NOT NULL DEFAULT FALSE,
  linked_vendor_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  encryption_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  access_control_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  logging_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  consent_status TEXT NOT NULL DEFAULT 'Required - Active',
  evidence_available BOOLEAN NOT NULL DEFAULT TRUE,
  expected_encryption BOOLEAN NOT NULL DEFAULT TRUE,
  expected_access_control BOOLEAN NOT NULL DEFAULT TRUE,
  expected_logging BOOLEAN NOT NULL DEFAULT TRUE,
  expected_log_retention INTEGER NOT NULL DEFAULT 180,
  risk_score INTEGER NOT NULL DEFAULT 0,
  risk_level TEXT NOT NULL DEFAULT 'Low',
  risk_factors_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_data_assets_org ON data_assets(organization_id);
CREATE INDEX IF NOT EXISTS idx_data_assets_risk ON data_assets(risk_level);

CREATE TABLE IF NOT EXISTS vendors (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  vendor_name TEXT NOT NULL,
  category TEXT NOT NULL,
  services TEXT NOT NULL,
  personal_data_accessed JSONB NOT NULL DEFAULT '[]'::jsonb,
  data_sharing_purpose TEXT NOT NULL DEFAULT '',
  processing_location TEXT NOT NULL DEFAULT 'India',
  contract_status TEXT NOT NULL DEFAULT 'Active - DPA Signed',
  security_assessment_status TEXT NOT NULL DEFAULT 'Approved',
  encryption_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  access_control_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  last_assessment_date TIMESTAMPTZ,
  risk_score INTEGER NOT NULL DEFAULT 0,
  risk_level TEXT NOT NULL DEFAULT 'Low',
  risk_factors_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vendors_org ON vendors(organization_id);
CREATE INDEX IF NOT EXISTS idx_vendors_risk ON vendors(risk_level);

CREATE TABLE IF NOT EXISTS regulatory_requirements (
  id TEXT PRIMARY KEY,
  framework TEXT NOT NULL,
  requirement_code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  legal_reference TEXT NOT NULL,
  compliance_category TEXT NOT NULL,
  expected_control TEXT NOT NULL,
  evidence_required TEXT NOT NULL,
  risk_level TEXT NOT NULL,
  official_source_url TEXT NOT NULL,
  effective_date TEXT NOT NULL,
  applicability TEXT NOT NULL DEFAULT 'Applicable',
  mapping_verification_status TEXT NOT NULL,
  rule_key TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS assessments (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  assessment_name TEXT NOT NULL,
  compliance_score INTEGER NOT NULL DEFAULT 0,
  framework_scores_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_findings INTEGER NOT NULL DEFAULT 0,
  compliant_count INTEGER NOT NULL DEFAULT 0,
  partial_count INTEGER NOT NULL DEFAULT 0,
  non_compliant_count INTEGER NOT NULL DEFAULT 0,
  needs_review_count INTEGER NOT NULL DEFAULT 0,
  not_applicable_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Completed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS assessment_findings (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  requirement_id TEXT NOT NULL REFERENCES regulatory_requirements(id) ON DELETE CASCADE,
  asset_id TEXT REFERENCES data_assets(id) ON DELETE SET NULL,
  vendor_id TEXT REFERENCES vendors(id) ON DELETE SET NULL,
  dedupe_key TEXT NOT NULL DEFAULT '',
  finding_title TEXT NOT NULL,
  description TEXT NOT NULL,
  evidence_summary TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  severity TEXT NOT NULL,
  risk_score INTEGER NOT NULL DEFAULT 0,
  recommendation TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS drift_events (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL REFERENCES data_assets(id) ON DELETE CASCADE,
  parameter_name TEXT NOT NULL,
  previous_value TEXT NOT NULL,
  current_value TEXT NOT NULL,
  severity TEXT NOT NULL,
  recommendation TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'Manual Change Detection',
  status TEXT NOT NULL DEFAULT 'Open',
  detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS remediation_actions (
  id TEXT PRIMARY KEY,
  finding_id TEXT REFERENCES assessment_findings(id) ON DELETE SET NULL,
  dedupe_key TEXT NOT NULL UNIQUE,
  action_description TEXT NOT NULL,
  rationale TEXT NOT NULL DEFAULT '',
  assigned_to TEXT NOT NULL,
  priority TEXT NOT NULL,
  due_date TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'Open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- NOTE: Enable Row Level Security (RLS) in Supabase before production use:
-- ALTER TABLE data_assets ENABLE ROW LEVEL SECURITY;
-- Create organization-scoped policies matched to your auth.jwt() claims.
