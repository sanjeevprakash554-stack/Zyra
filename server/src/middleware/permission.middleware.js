const prisma = require('../config/db');

const PERMISSION_MODULES = Object.freeze([
  'Dashboard',
  'Departments',
  'Designations',
  'Employee Management',
  'Attendance',
  'Leave Management',
  'Tasks & Projects',
  'Finance & Payroll',
  'Reports & Analytics',
  'Announcements',
  'Audit Logs',
  'User Management',
  'Settings',
]);

const PERMISSION_ACTIONS = Object.freeze([
  'View',
  'Create',
  'Edit',
  'Delete',
  'Approve',
  'Export',
  'Manage Access',
]);

const ALL_PERMISSION_KEYS = Object.freeze(
  PERMISSION_MODULES.flatMap((mod) => PERMISSION_ACTIONS.map((act) => `${mod}:${act}`))
);
const VALID_PERMISSION_KEY_SET = new Set(ALL_PERMISSION_KEYS);

const SYSTEM_ROLE_RANK = Object.freeze({
  user: 1,
  hr: 2,
  admin: 3,
});

function permissionKey(moduleName, actionName) {
  return `${moduleName}:${actionName}`;
}

function isValidPermissionKey(key) {
  return VALID_PERMISSION_KEY_SET.has(String(key || ''));
}

function getSystemRoleRank(role) {
  return SYSTEM_ROLE_RANK[role] || 0;
}

/**
 * Loads the authenticated user's current role and granted permissions directly
 * from PostgreSQL. Never trusts role claims or permission lists from the client
 * or JWT payload alone.
 */
async function resolveCallerAuth(userId) {
  const numericId = Number(userId);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return { ok: false, status: 401, error: 'Authentication required' };
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: numericId },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      employmentStatus: true,
      customRoleId: true,
      customRole: {
        select: {
          id: true,
          code: true,
          name: true,
          systemRole: true,
          isSystem: true,
          status: true,
          permissions: {
            select: {
              permission: {
                select: {
                  key: true,
                  module: true,
                  action: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!dbUser) {
    return { ok: false, status: 401, error: 'Account no longer exists' };
  }

  if (dbUser.employmentStatus === 'exited') {
    return { ok: false, status: 403, error: 'Account is deactivated' };
  }

  // User has an explicit DB-backed custom role: enforce its exact permission set.
  if (dbUser.customRoleId !== null) {
    const roleDef = dbUser.customRole;
    if (!roleDef || roleDef.status !== 'Active') {
      return {
        ok: false,
        status: 403,
        error: 'Assigned role is inactive or missing',
      };
    }

    const keys = new Set(
      (roleDef.permissions || [])
        .map((rp) => rp.permission?.key)
        .filter((k) => k && VALID_PERMISSION_KEY_SET.has(k))
    );

    return {
      ok: true,
      user: {
        id: dbUser.id,
        fullName: dbUser.fullName,
        email: dbUser.email,
        role: dbUser.role,
        employmentStatus: dbUser.employmentStatus,
        customRoleId: dbUser.customRoleId,
      },
      customRole: {
        id: roleDef.id,
        code: roleDef.code,
        name: roleDef.name,
        systemRole: roleDef.systemRole,
        isSystem: roleDef.isSystem,
        status: roleDef.status,
      },
      permissionKeys: keys,
      isLegacyUnassignedAdmin: false,
    };
  }

  // Backward-compatible safeguard: existing DB-verified `role: 'admin'` accounts
  // whose customRoleId has not been backfilled yet are not locked out.
  // Non-admin accounts without a customRoleId are denied by default.
  if (dbUser.role === 'admin') {
    return {
      ok: true,
      user: {
        id: dbUser.id,
        fullName: dbUser.fullName,
        email: dbUser.email,
        role: dbUser.role,
        employmentStatus: dbUser.employmentStatus,
        customRoleId: null,
      },
      customRole: null,
      permissionKeys: new Set(ALL_PERMISSION_KEYS),
      isLegacyUnassignedAdmin: true,
    };
  }

  return {
    ok: false,
    status: 403,
    error: 'No active role permissions assigned for this resource',
  };
}

function hasPermissionKey(authContext, requiredKey) {
  if (!authContext || !authContext.ok) return false;
  if (!isValidPermissionKey(requiredKey)) return false;
  return authContext.permissionKeys instanceof Set && authContext.permissionKeys.has(requiredKey);
}

/**
 * Centralized deny-by-default RBAC middleware.
 * Validates module/action against canonical allowlists, verifies the caller's
 * trusted DB role/permissions on every request, and fails closed (503) if the
 * permission database is unavailable.
 */
function requirePermission(moduleName, actionName) {
  const requiredKey = permissionKey(moduleName, actionName);

  return async (req, res, next) => {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (!isValidPermissionKey(requiredKey)) {
      return res.status(403).json({ error: 'Permission denied: invalid module or action' });
    }

    let authContext;
    try {
      authContext = await resolveCallerAuth(req.user.id);
    } catch {
      // Fail closed — never grant access when the permission database is unreachable.
      return res.status(503).json({ error: 'Authorization service unavailable' });
    }

    if (!authContext.ok) {
      return res.status(authContext.status).json({ error: authContext.error });
    }

    if (!hasPermissionKey(authContext, requiredKey)) {
      return res.status(403).json({
        error: `Forbidden: missing "${moduleName}" (${actionName}) permission`,
      });
    }

    // Keep req.user aligned with trusted DB state and expose authContext downstream
    req.user = {
      ...req.user,
      role: authContext.user.role,
      fullName: authContext.user.fullName,
      email: authContext.user.email,
      customRoleId: authContext.user.customRoleId,
    };
    req.authContext = authContext;
    return next();
  };
}

module.exports = {
  PERMISSION_MODULES,
  PERMISSION_ACTIONS,
  ALL_PERMISSION_KEYS,
  SYSTEM_ROLE_RANK,
  permissionKey,
  isValidPermissionKey,
  getSystemRoleRank,
  resolveCallerAuth,
  hasPermissionKey,
  requirePermission,
};
