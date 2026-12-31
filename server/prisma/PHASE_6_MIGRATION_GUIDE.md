# Zyra HRMS — Phase 6 Database Migration & Backfill Guide

> [!CAUTION]
> **Do NOT run `prisma migrate resolve --applied` or `prisma migrate deploy` against Render production until you complete the read-only verification in Step 1.** Never run `prisma migrate reset` or destructive `DROP` commands on production.

---

## 1. Repository State Findings (Verified Read-Only)

- `render.yaml` runs: `npm install && npx prisma generate && npx prisma migrate deploy`.
- Before Phase 6, `server/prisma/migrations/` **did not exist** in git history.
- Therefore, an existing Render PostgreSQL database was likely initialized via `prisma db push`, a manual script, or is still empty.
- Phase 6 introduces **three migrations** (applied in strict chronological order):
  1. `20261230000000_init_baseline` — exact pre-Phase-6 schema (for fresh empty DBs and accurate baselining).
  2. `20261231080000_phase6_admin_infra` — strictly additive tables (`Department`, `Designation`, `RoleDefinition`, `Permission`, `RolePermission`, `PasswordResetToken`, `UserSession`, `AuditLog`) and **nullable** foreign keys / `lastLoginAt` on `User` and `Invitation`. Legacy `User.department`, `User.jobTitle`, and `User.role` remain intact.
  3. `20261231090000_phase6_5_audit_enrichment` — strictly additive enrichment columns (`actorEmail`, `entityType`, `status`, `beforeState`, `afterState`, `userAgent`) and query indexes on `AuditLog`.

---

## 2. Step 1 — Read-Only Render Database Verification

Connect to your Render PostgreSQL database using `psql "$DATABASE_URL"` (read-only queries only) and take a **full database backup/snapshot first**.

```sql
-- 1. List existing tables in public schema
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;

-- 2. Check whether Prisma migration history exists
SELECT EXISTS (
  SELECT 1
  FROM information_schema.tables
  WHERE table_schema = 'public'
    AND table_name = '_prisma_migrations'
) AS has_prisma_migrations_table;

-- 3. If the above returned true, inspect applied migrations
SELECT migration_name, finished_at, rolled_back_at
FROM "_prisma_migrations"
ORDER BY started_at;

-- 4. Verify whether any Phase 6 tables or User columns already exist
SELECT column_name
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'User'
ORDER BY ordinal_position;

-- 5. Snapshot row counts before migrating
SELECT 'User' AS tbl, COUNT(*) FROM "User"
UNION ALL SELECT 'Invitation', COUNT(*) FROM "Invitation"
UNION ALL SELECT 'LeaveRequest', COUNT(*) FROM "LeaveRequest"
UNION ALL SELECT 'Payment', COUNT(*) FROM "Payment"
UNION ALL SELECT 'Task', COUNT(*) FROM "Task";
```

---

## 3. Step 2 — Choose the Exact Migration Path

Run these commands from `server/` after installing dependencies (`npm install`) and setting `DATABASE_URL` to your target database (always test on a staging copy before production).

### Case A — Fresh, Empty Database (no tables in `public`)
```bash
npx prisma validate
npx prisma generate
npx prisma migrate deploy
# Optionally populate demo data (dev/staging ONLY — wipes tables!):
# npm run seed
# Or run non-destructive metadata seed on an empty DB:
node prisma/backfillPhase6.js
```

### Case B — Existing `db push` Database (base tables exist, NO `_prisma_migrations`, NO Phase 6 tables)
1. Confirm **all 10 pre-Phase-6 tables** (`User`, `Invitation`, `AttendanceLog`, `Project`, `ProjectMilestone`, `Task`, `LeaveRequest`, `Payment`, `AttendanceViewLog`, `CalendarEvent`) match `20261230000000_init_baseline/migration.sql`.
2. Take a Render PostgreSQL backup/snapshot.
3. Baseline **only** the pre-Phase-6 migration (do NOT mark Phase 6 as applied):
   ```bash
   npx prisma validate
   npx prisma migrate resolve --applied 20261230000000_init_baseline
   ```
4. Apply **only** the additive Phase 6 migration:
   ```bash
   npx prisma migrate deploy
   npx prisma generate
   ```
5. Run the **non-destructive, idempotent** backfill script (preserves all existing users, tasks, leaves, payments, and legacy columns):
   ```bash
   node prisma/backfillPhase6.js
   ```

### Case C — Existing Database Already Has `_prisma_migrations` or Partial Phase 6 Tables
- **Stop.** Do not run `migrate resolve` or `migrate deploy` automatically.
- Compare `npx prisma migrate status` and the `information_schema` diff against `20261231080000_phase6_admin_infra/migration.sql`, then reconcile manually on a staging clone first.

---

## 4. Step 3 — Post-Migration Integrity Checks (Read-Only)

```sql
-- Confirm all Phase 6 tables exist and default metadata is populated
SELECT 'Department' AS tbl, COUNT(*) FROM "Department"
UNION ALL SELECT 'Designation', COUNT(*) FROM "Designation"
UNION ALL SELECT 'RoleDefinition', COUNT(*) FROM "RoleDefinition"
UNION ALL SELECT 'Permission', COUNT(*) FROM "Permission"
UNION ALL SELECT 'RolePermission', COUNT(*) FROM "RolePermission";
-- Expected minimums: Permission = 84 (12 modules x 7 actions), RoleDefinition >= 7, Department >= 8

-- Verify zero existing users lost legacy fields or missed FK links
SELECT
  COUNT(*) AS total_users,
  COUNT(*) FILTER (WHERE "departmentId" IS NULL) AS missing_dept_fk,
  COUNT(*) FILTER (WHERE "designationId" IS NULL) AS missing_desig_fk,
  COUNT(*) FILTER (WHERE "customRoleId" IS NULL) AS missing_role_fk,
  COUNT(*) FILTER (WHERE "role" = 'admin') AS admin_users
FROM "User";

-- Verify Sub-Phase 6.5 AuditLog enrichment columns exist
SELECT column_name
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'AuditLog'
ORDER BY ordinal_position;
```

Also verify idempotency by running `node prisma/backfillPhase6.js` a second time — all `*Created` and `*Linked` counts should be `0`.

---

## 5. Rollback Procedure (If Needed)

> [!WARNING]
> Because `20261231080000_phase6_admin_infra` is **strictly additive**, rolling back application code alone is safe — legacy columns remain populated. Use the SQL below **only** if you must physically remove the Phase 6 schema additions after confirming no new production data lives in the Phase 6 tables.

```sql
BEGIN;

-- Drop foreign keys on existing tables
ALTER TABLE "User"
  DROP CONSTRAINT IF EXISTS "User_departmentId_fkey",
  DROP CONSTRAINT IF EXISTS "User_designationId_fkey",
  DROP CONSTRAINT IF EXISTS "User_customRoleId_fkey";

ALTER TABLE "Invitation"
  DROP CONSTRAINT IF EXISTS "Invitation_departmentId_fkey",
  DROP CONSTRAINT IF EXISTS "Invitation_designationId_fkey";

-- Drop indexes on existing tables
DROP INDEX IF EXISTS "User_departmentId_idx";
DROP INDEX IF EXISTS "User_designationId_idx";
DROP INDEX IF EXISTS "User_customRoleId_idx";
DROP INDEX IF EXISTS "Invitation_departmentId_idx";
DROP INDEX IF EXISTS "Invitation_designationId_idx";

-- Drop additive nullable columns on existing tables
ALTER TABLE "User"
  DROP COLUMN IF EXISTS "departmentId",
  DROP COLUMN IF EXISTS "designationId",
  DROP COLUMN IF EXISTS "customRoleId",
  DROP COLUMN IF EXISTS "lastLoginAt";

ALTER TABLE "Invitation"
  DROP COLUMN IF EXISTS "departmentId",
  DROP COLUMN IF EXISTS "designationId";

-- Drop Phase 6 tables (reverse dependency order)
DROP TABLE IF EXISTS "AuditLog";
DROP TABLE IF EXISTS "UserSession";
DROP TABLE IF EXISTS "PasswordResetToken";
DROP TABLE IF EXISTS "RolePermission";
DROP TABLE IF EXISTS "Permission";
DROP TABLE IF EXISTS "RoleDefinition";
DROP TABLE IF EXISTS "Designation";
DROP TABLE IF EXISTS "Department";

COMMIT;
```

After rolling back SQL manually, mark both Phase 6 migrations rolled back in Prisma (only if `_prisma_migrations` recorded them):
```bash
npx prisma migrate resolve --rolled-back 20261231090000_phase6_5_audit_enrichment
npx prisma migrate resolve --rolled-back 20261231080000_phase6_admin_infra
```

Alternatively, restore the pre-migration Render PostgreSQL snapshot directly.

---

## 6. Environment Limitations Noted in Sub-Phase 6.1

- `server/node_modules` and `server/.env` (`DATABASE_URL`) are not present in this local workspace.
- Therefore, `npx prisma validate`, `npx prisma generate`, live PostgreSQL migration execution, and Render DB state verification **must** be executed in an environment with `server` dependencies and database access.
