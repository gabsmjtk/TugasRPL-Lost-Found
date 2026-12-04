-- Security hardening for CampusFind tables accessed only through the authenticated Express API.
-- The API connects to PostgreSQL with the trusted postgres role; the browser uses Axios
-- against the API and Supabase JS only for Storage from the backend.
-- Direct Supabase Data API access is therefore not required for these application tables.

-- Enable RLS as defense in depth. No policies are granted to anon/authenticated:
-- reads and writes are performed by the trusted backend using its database connection.
ALTER TABLE public."User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Category" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Report" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."ReportImage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Claim" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Handover" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."AuditLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."_prisma_migrations" ENABLE ROW LEVEL SECURITY;

-- Remove broad Data API grants that were previously present on legacy tables.
REVOKE ALL PRIVILEGES ON TABLE
  public."User",
  public."Category",
  public."Report",
  public."ReportImage",
  public."Claim",
  public."Handover",
  public."AuditLog",
  public."_prisma_migrations"
FROM anon, authenticated;

-- Prevent future tables created by the Prisma migration role from being exposed by default.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon, authenticated;
