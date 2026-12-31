/**
 * Safety guard for live PostgreSQL integration tests.
 *
 * CRITICAL INVARIANTS:
 * - Strictly requires TEST_DATABASE_URL (NEVER falls back to DATABASE_URL).
 * - Rejects URLs whose database name does not look like a dedicated test/CI DB
 *   unless ALLOW_UNSAFE_TEST_DB=true is explicitly provided by the operator.
 */

function getSafeTestDatabaseUrl() {
  const url = (process.env.TEST_DATABASE_URL || '').trim();
  if (!url) {
    return {
      ok: false,
      reason:
        'TEST_DATABASE_URL is not set. Live PostgreSQL integration tests are BLOCKED until a dedicated test database URL is configured.',
    };
  }

  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return {
      ok: false,
      reason: 'TEST_DATABASE_URL is not a valid PostgreSQL connection URL.',
    };
  }

  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
    return {
      ok: false,
      reason: `TEST_DATABASE_URL must use postgres:// or postgresql:// (got ${parsed.protocol}).`,
    };
  }

  const dbName = decodeURIComponent(parsed.pathname.replace(/^\/+/, '')).split('?')[0];
  const looksSafe = /(^|[_-])(test|ci|spec|sandbox)([_-]|$)/i.test(dbName);
  if (!looksSafe && process.env.ALLOW_UNSAFE_TEST_DB !== 'true') {
    return {
      ok: false,
      reason: `Refusing to run integration tests against database "${dbName}" because its name does not indicate a test/CI database. Rename it (e.g. zyra_test) or set ALLOW_UNSAFE_TEST_DB=true explicitly.`,
    };
  }

  return { ok: true, url, dbName };
}

module.exports = { getSafeTestDatabaseUrl };
