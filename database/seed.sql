-- =============================================================================
-- TrustGrid — Reference PostgreSQL / Supabase Seed Data
-- All data below is synthetic demonstration data. No real personal data is used.
-- For local SQLite MVP execution, run `npm run db:seed` (executes prisma/seed.ts).
-- =============================================================================

INSERT INTO organizations (
  id, name, industry, country, dpo_name, dpo_email,
  grievance_officer_contact, cert_in_poc_email,
  ntp_sync_configured, incident_response_plan, privacy_notice_published,
  breach_notification_sop, grievance_portal_active
) VALUES (
  'org-apex-001',
  'Apex Technologies Pvt. Ltd.',
  'Enterprise SaaS & IT Services',
  'India',
  'Priya Sharma',
  'dpo@apex-tech.example',
  'grievance@apex-tech.example | +91-80-4000-0100 (Synthetic)',
  'certin-poc@apex-tech.example',
  TRUE,
  TRUE,
  TRUE,
  FALSE,
  TRUE
) ON CONFLICT (id) DO NOTHING;

INSERT INTO users (id, organization_id, name, email, role) VALUES
  ('usr-001', 'org-apex-001', 'Priya Sharma', 'priya.sharma@apex-tech.example', 'Data Protection Officer'),
  ('usr-002', 'org-apex-001', 'Rohan Kulkarni', 'rohan.kulkarni@apex-tech.example', 'Security Lead'),
  ('usr-003', 'org-apex-001', 'Meera Nair', 'meera.nair@apex-tech.example', 'Compliance Analyst')
ON CONFLICT (id) DO NOTHING;

-- Note: Full regulatory requirements, computed risk scores, initial assessment,
-- drift events, and remediation actions are seeded identically and dynamically
-- by running `npm run db:seed` (`prisma/seed.ts`).
