-- Migration: Allow claim resubmission while preserving full claim history
-- Safety: Non-destructive migration; does not delete or modify any existing Claim rows.
-- Concurrency: Enforces at most one active claim (PENDING or APPROVED) per (ReportId, ClaimantId)
--              at the database level via a PostgreSQL partial unique index.

-- 1. Drop the old unconditional unique index on (ReportId, ClaimantId)
DROP INDEX IF EXISTS "Claim_ReportId_ClaimantId_key";

-- 2. Add a standard lookup index for claim history queries by (ReportId, ClaimantId)
CREATE INDEX IF NOT EXISTS "Claim_ReportId_ClaimantId_idx" ON "Claim"("ReportId", "ClaimantId");

-- 3. Enforce at most one active (PENDING or APPROVED) claim per user per report
CREATE UNIQUE INDEX IF NOT EXISTS "Claim_ReportId_ClaimantId_active_key"
  ON "Claim"("ReportId", "ClaimantId")
  WHERE "Status" IN ('PENDING', 'APPROVED');
