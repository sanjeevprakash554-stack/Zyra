/**
 * Zyra HRMS — Sub-Phase 10.2 Live HTTP Server Smoke Test (No DB Required)
 *
 * Starts the REAL Express application via `app.listen(0)` and validates live
 * HTTP behavior, security headers, routing, and fail-closed responses WITHOUT
 * touching PostgreSQL.
 */

const test = require('node:test');
const assert = require('node:assert/strict');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'phase-10-live-http-smoke-secret-min-32';
process.env.NODE_ENV = 'test';

const app = require('../../src/app');

test('Live Express HTTP server smoke test (no database required)', async () => {
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  try {
    // 1. /api/health responds 200 with security headers
    const health = await fetch(`${baseUrl}/health`);
    assert.equal(health.status, 200);
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(health.headers.get('x-frame-options'), 'DENY');
    assert.equal((await health.json()).status, 'ok');

    // 2. Protected routes reject unauthenticated HTTP requests with 401
    for (const route of [
      '/auth/session',
      '/admin/dashboard',
      '/admin/employees',
      '/admin/departments',
      '/admin/designations',
      '/admin/announcements',
      '/admin/audit-logs',
      '/admin/audit-logs/export',
      '/admin/view-logs',
      '/admin/settings',
      '/hr/employees',
      '/user/payslip',
      '/shared/leaves',
    ]) {
      const res = await fetch(`${baseUrl}${route}`);
      assert.equal(res.status, 401, `${route} must reject unauthenticated requests`);
    }

    // 3. Invalid JWT rejected with 401
    const badJwt = await fetch(`${baseUrl}/admin/settings`, {
      headers: { Authorization: 'Bearer not-a-real-jwt' },
    });
    assert.equal(badJwt.status, 401);

    // 4. Empty login body rejected with 400 (no DB query needed)
    const emptyLogin = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(emptyLogin.status, 400);

    // 5. Unknown API route returns 404
    const missing = await fetch(`${baseUrl}/does-not-exist`);
    assert.equal(missing.status, 404);
  } finally {
    server.close();
  }
});
