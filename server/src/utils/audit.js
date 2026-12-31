const prisma = require('../config/db');

const SENSITIVE_KEY_PATTERN =
  /pass(word)?|pwd|secret|token|jwt|hash|cookie|authorization|smtp|credential|api[-_]?key|private[-_]?key|document[-_]?content|bank[-_]?account|account[-_]?number|card[-_]?number|\bcvv\b|sessionid|\bsid\b/i;

const MAX_SANITIZE_DEPTH = 6;

/**
 * Recursively strips sensitive authentication secrets from nested objects and
 * arrays, and guards against circular references / excessive nesting.
 */
function sanitizeAuditValue(value, seen = new WeakSet(), depth = 0) {
  if (value === null || value === undefined) return value;
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Error) {
    return { name: value.name || 'Error', message: value.message || 'Unknown error' };
  }
  if (typeof value !== 'object') return String(value);

  if (seen.has(value)) return '[Circular]';
  if (depth >= MAX_SANITIZE_DEPTH) return '[MaxDepth]';
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeAuditValue(item, seen, depth + 1));
  }

  const out = {};
  for (const [key, val] of Object.entries(value)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      out[key] = '[REDACTED]';
    } else {
      out[key] = sanitizeAuditValue(val, seen, depth + 1);
    }
  }
  return out;
}

function extractRequestMeta(req) {
  if (!req) return { ipAddress: null, userAgent: null };
  const fwd = req.headers?.['x-forwarded-for'];
  const rawIp = fwd ? String(fwd).split(',')[0].trim() : req.ip || req.socket?.remoteAddress || '';
  const ua = req.headers?.['user-agent'] || '';
  return {
    ipAddress: rawIp ? rawIp.slice(0, 64) : null,
    userAgent: ua ? String(ua).slice(0, 255) : null,
  };
}

const VALID_AUDIT_SEVERITIES = new Set(['Information', 'Warning', 'Critical']);

const CRITICAL_ACTION_PATTERN =
  /login\s*(failed|blocked)|account\s*deactivated|sessions?\s*revoked|password\s*reset|permissions?\s*updated|role\s*deleted|user\s*role\s*changed|access\s*revoked/i;
const WARNING_ACTION_PATTERN =
  /archived|rejected|cancelled|deactivated|revoked|failed|reset|settings|updated/i;

function classifyAuditSeverity({ module = '', action = '', status = 'success', severity = null } = {}) {
  if (severity && VALID_AUDIT_SEVERITIES.has(severity)) {
    return severity;
  }
  const mod = String(module || '').trim();
  const act = String(action || '').trim();

  if (CRITICAL_ACTION_PATTERN.test(act)) return 'Critical';
  if (mod === 'Security' && status === 'failure') return 'Critical';
  if (act === 'Deleted' && ['Employees', 'Departments', 'Designations', 'User & Roles'].includes(mod)) {
    return 'Critical';
  }
  if (mod === 'Settings' && act === 'Reset') return 'Critical';

  if (status === 'failure') return 'Warning';
  if (mod === 'Settings' && WARNING_ACTION_PATTERN.test(act)) return 'Warning';
  if (/archived|rejected|cancelled|deactivated|revoked|failed|deleted|retried|\binactive\b/i.test(act)) {
    return 'Warning';
  }
  return 'Information';
}

function buildAuditData({
  req = null,
  actor = null,
  module = 'General',
  action = 'Updated',
  target = '—',
  entityType = null,
  recordId = null,
  description = '',
  beforeState = null,
  afterState = null,
  status = 'success',
  severity = null,
  metadata = null,
}) {
  const reqMeta = extractRequestMeta(req);
  const resolvedActor = actor || req?.user || null;
  const resolvedStatus = status === 'failure' ? 'failure' : 'success';
  const resolvedSeverity = classifyAuditSeverity({
    module,
    action,
    status: resolvedStatus,
    severity,
  });

  return {
    actorId: resolvedActor?.id ? Number(resolvedActor.id) : null,
    actorName: String(resolvedActor?.fullName || resolvedActor?.name || 'System').slice(0, 120),
    actorEmail: resolvedActor?.email ? String(resolvedActor.email).slice(0, 160) : null,
    actorRole: String(resolvedActor?.role || 'system').slice(0, 40),
    module: String(module || 'General').slice(0, 60),
    action: String(action || 'Updated').slice(0, 80),
    target: String(target || '—').slice(0, 200),
    entityType: entityType ? String(entityType).slice(0, 60) : null,
    description: String(description || '').slice(0, 500),
    recordId: recordId !== null && recordId !== undefined && recordId !== '' ? String(recordId).slice(0, 80) : null,
    status: resolvedStatus,
    severity: resolvedSeverity,
    beforeState: beforeState !== null && beforeState !== undefined ? sanitizeAuditValue(beforeState) : undefined,
    afterState: afterState !== null && afterState !== undefined ? sanitizeAuditValue(afterState) : undefined,
    ipAddress: reqMeta.ipAddress,
    userAgent: reqMeta.userAgent,
    metadata: metadata !== null && metadata !== undefined ? sanitizeAuditValue(metadata) : undefined,
  };
}

/**
 * Transactional / strict audit writer.
 * Pass a Prisma transaction client (`tx`) so audit failure rolls back the mutation atomically.
 */
async function writeAuditLog(payload, client = prisma) {
  const data = buildAuditData(payload);
  return client.auditLog.create({ data });
}

/**
 * Best-effort audit writer for security / failed-auth events so an audit DB outage
 * never alters generic authentication responses or triggers recursive logging.
 */
async function logSecurityAudit(payload) {
  try {
    await writeAuditLog(payload, prisma);
    return { persisted: true };
  } catch (err) {
    console.error('Security audit write failed:', err?.code || 'AUDIT_ERR');
    return { persisted: false };
  }
}

const logAuditEvent = writeAuditLog;

module.exports = {
  SENSITIVE_KEY_PATTERN,
  VALID_AUDIT_SEVERITIES,
  classifyAuditSeverity,
  sanitizeAuditValue,
  extractRequestMeta,
  buildAuditData,
  writeAuditLog,
  logAuditEvent,
  logSecurityAudit,
};
