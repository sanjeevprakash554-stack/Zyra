-- Zyra HRMS Sub-Phase 6.5 — Additive AuditLog Enrichment Migration
-- All new columns are nullable or defaulted. Preserves existing AuditLog rows.

ALTER TABLE "AuditLog"
    ADD COLUMN "actorEmail" TEXT,
    ADD COLUMN "entityType" TEXT,
    ADD COLUMN "status" TEXT NOT NULL DEFAULT 'success',
    ADD COLUMN "beforeState" JSONB,
    ADD COLUMN "afterState" JSONB,
    ADD COLUMN "userAgent" TEXT;

CREATE INDEX "AuditLog_action_createdAt_idx" ON "AuditLog"("action", "createdAt");
CREATE INDEX "AuditLog_status_createdAt_idx" ON "AuditLog"("status", "createdAt");
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");
