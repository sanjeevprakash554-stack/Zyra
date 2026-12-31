-- Zyra HRMS Phase 8 — Audit Log Severity Classification (Strictly Additive)
-- Preserves all existing AuditLog records; existing rows default to 'Information'.

ALTER TABLE "AuditLog"
  ADD COLUMN "severity" TEXT NOT NULL DEFAULT 'Information';

CREATE INDEX "AuditLog_severity_createdAt_idx" ON "AuditLog"("severity", "createdAt");
