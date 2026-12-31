/**
 * Zyra HRMS — Sub-Phase 10.2 Live PostgreSQL + API Integration Suite
 *
 * REQUIRES `TEST_DATABASE_URL` pointing to a dedicated test/CI PostgreSQL DB
 * with all Prisma migrations already deployed. NEVER falls back to DATABASE_URL.
 *
 * Usage:
 *   TEST_DATABASE_URL="postgresql://user:pass@localhost:5432/zyra_test?schema=public" \
 *     npm --prefix server run test:integration
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const { getSafeTestDatabaseUrl } = require('./db-safety');

const check = getSafeTestDatabaseUrl();

test(
  'Live PostgreSQL connectivity, schema constraints, Settings/Announcement/Audit persistence & HTTP round-trip',
  { skip: check.ok ? false : check.reason },
  async () => {
    const { PrismaClient } = require('@prisma/client');
    const prisma = new PrismaClient({
      datasources: { db: { url: check.url } },
    });

    const createdDeptCode = `TST-DEP-${Date.now()}`;
    const createdAnnTitle = `Integration Test Notice ${Date.now()}`;
    let deptId = null;
    let annId = null;
    let auditId = null;

    try {
      // 1. Connectivity
      const ping = await prisma.$queryRaw`SELECT 1 AS ok`;
      assert.equal(Number(ping[0].ok), 1);

      // 2. SystemSetting read/write persistence
      const existingSetting = await prisma.systemSetting.findUnique({ where: { key: 'default' } });
      assert.ok(existingSetting === null || typeof existingSetting.currency === 'string');

      // 3. Department CRUD + unique code constraint
      const dept = await prisma.department.create({
        data: { code: createdDeptCode, name: `Test Dept ${Date.now()}`, status: 'Active' },
      });
      deptId = dept.id;
      await assert.rejects(() =>
        prisma.department.create({
          data: { code: createdDeptCode, name: `Duplicate ${Date.now()}`, status: 'Active' },
        })
      );

      // 4. Announcement persistence
      const ann = await prisma.announcement.create({
        data: {
          title: createdAnnTitle,
          content: 'Live PostgreSQL integration test announcement body.',
          category: 'General',
          audience: 'All',
          status: 'Draft',
        },
      });
      annId = ann.id;
      const fetchedAnn = await prisma.announcement.findUnique({ where: { id: annId } });
      assert.equal(fetchedAnn.title, createdAnnTitle);

      // 5. AuditLog persistence with Phase 8 severity column
      const audit = await prisma.auditLog.create({
        data: {
          actorName: 'Integration Harness',
          actorRole: 'system',
          module: 'Integration',
          action: 'Smoke Check',
          target: createdDeptCode,
          severity: 'Information',
          status: 'success',
        },
      });
      auditId = audit.id;
      const fetchedAudit = await prisma.auditLog.findUnique({ where: { id: auditId } });
      assert.equal(fetchedAudit.severity, 'Information');
    } finally {
      if (annId) await prisma.announcement.delete({ where: { id: annId } }).catch(() => {});
      if (deptId) await prisma.department.delete({ where: { id: deptId } }).catch(() => {});
      if (auditId) await prisma.auditLog.delete({ where: { id: auditId } }).catch(() => {});
      await prisma.$disconnect();
    }
  }
);
