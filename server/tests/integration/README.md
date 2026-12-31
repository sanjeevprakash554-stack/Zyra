# Zyra HRMS — Live Database & API Integration Harness

This directory clearly separates three test layers:

1. **Mock-Prisma unit/HTTP tests** (`server/tests/*.test.js`) — run with `npm --prefix server test` (no DB required).
2. **Live Express HTTP smoke test** (`live-http-smoke.test.js`) — starts the real Express app with `app.listen(0)` and tests `/api/health`, security headers, 401/400/404 handling (no DB required).
3. **Live PostgreSQL integration tests** (`live-api-db.test.js`) — strictly require `TEST_DATABASE_URL` pointing to a **dedicated test/CI database** (never falls back to `DATABASE_URL`!).

## Setup & Execution

```bash
# 1. Point TEST_DATABASE_URL to a dedicated test database (must include test/ci/spec/sandbox in DB name)
export TEST_DATABASE_URL="postgresql://postgres:postgres@localhost:5432/zyra_test?schema=public"

# 2. Deploy existing migrations (DO NOT run destructive resets on non-test DBs)
DATABASE_URL="$TEST_DATABASE_URL" npx --prefix server prisma migrate deploy

# 3. Run idempotent RBAC backfill twice
DATABASE_URL="$TEST_DATABASE_URL" node server/prisma/backfillPhase6.js
DATABASE_URL="$TEST_DATABASE_URL" node server/prisma/backfillPhase6.js

# 4. Run live integration suite
npm --prefix server run test:integration
```

If `TEST_DATABASE_URL` is unset, `live-api-db.test.js` safely **skips** and reports the suite as **BLOCKED** rather than silently passing or hitting a production database.
