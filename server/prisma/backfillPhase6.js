/**
 * Zyra HRMS — Phase 6 Idempotent, Non-Destructive Backfill & Default Metadata Seed
 *
 * Safe to run repeatedly on existing production/staging databases:
 *   node prisma/backfillPhase6.js
 *
 * Guarantees:
 * - Never deletes any rows.
 * - Never overwrites legacy User.department, User.jobTitle, or User.role fields.
 * - Never overwrites operator-edited Department/Designation/Role metadata on re-runs.
 * - Only fills nullable foreign keys (departmentId, designationId, customRoleId, headId)
 *   when they are currently NULL.
 * - Discovers any non-default department/jobTitle strings from existing User and Invitation
 *   rows so zero legacy assignments become orphaned.
 */

const PERMISSION_MODULES = [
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
];

const PERMISSION_ACTIONS = [
  'View',
  'Create',
  'Edit',
  'Delete',
  'Approve',
  'Export',
  'Manage Access',
];

const DEFAULT_DEPARTMENTS = [
  {
    code: 'DEP-001',
    name: 'Engineering',
    description: 'Product development, QA, architecture, and platform maintenance.',
    budget: 1800000,
    status: 'Active',
  },
  {
    code: 'DEP-002',
    name: 'Human Resources',
    description: 'Recruitment, onboarding, attendance policies, and employee relations.',
    budget: 650000,
    status: 'Active',
  },
  {
    code: 'DEP-003',
    name: 'Sales',
    description: 'Client acquisition, revenue pipeline, and partner relationships.',
    budget: 950000,
    status: 'Active',
  },
  {
    code: 'DEP-004',
    name: 'Finance',
    description: 'Accounting, payroll verification, invoicing, and budget controls.',
    budget: 1100000,
    status: 'Active',
  },
  {
    code: 'DEP-005',
    name: 'Management',
    description: 'Executive leadership, strategy, and cross-functional governance.',
    budget: 1200000,
    status: 'Active',
  },
  {
    code: 'DEP-006',
    name: 'Operations',
    description: 'Day-to-day facilities, vendor coordination, and internal workflows.',
    budget: 500000,
    status: 'Active',
  },
  {
    code: 'DEP-007',
    name: 'Marketing',
    description: 'Brand communications, campaigns, and product positioning.',
    budget: 700000,
    status: 'Active',
  },
  {
    code: 'DEP-008',
    name: 'Other',
    description: 'Miscellaneous or temporary cross-functional assignments.',
    budget: 0,
    status: 'Active',
  },
];

const DEFAULT_DESIGNATIONS = [
  {
    code: 'DES-001',
    name: 'Junior Software Developer',
    description: 'Builds and maintains frontend and backend application features under mentorship.',
    departmentName: 'Engineering',
    level: 'Junior',
    minSalary: 25000,
    maxSalary: 40000,
    status: 'Active',
  },
  {
    code: 'DES-002',
    name: 'Developer',
    description: 'Designs, implements, and tests core product modules end to end.',
    departmentName: 'Engineering',
    level: 'Mid',
    minSalary: 32000,
    maxSalary: 55000,
    status: 'Active',
  },
  {
    code: 'DES-003',
    name: 'Senior Software Developer',
    description: 'Leads architecture decisions, code reviews, and technical delivery.',
    departmentName: 'Engineering',
    level: 'Senior',
    minSalary: 55000,
    maxSalary: 95000,
    status: 'Active',
  },
  {
    code: 'DES-004',
    name: 'HR Executive',
    description: 'Manages onboarding, employee records, attendance, and leave operations.',
    departmentName: 'Human Resources',
    level: 'Mid',
    minSalary: 28000,
    maxSalary: 48000,
    status: 'Active',
  },
  {
    code: 'DES-005',
    name: 'Sales Executive',
    description: 'Handles client outreach, demos, proposals, and deal closures.',
    departmentName: 'Sales',
    level: 'Mid',
    minSalary: 28000,
    maxSalary: 50000,
    status: 'Active',
  },
  {
    code: 'DES-006',
    name: 'Accounts Executive',
    description: 'Oversees bookkeeping, billing, reconciliations, and payroll verification.',
    departmentName: 'Finance',
    level: 'Mid',
    minSalary: 35000,
    maxSalary: 75000,
    status: 'Active',
  },
  {
    code: 'DES-007',
    name: 'Managing Director',
    description: 'Executive oversight of strategy, finance, people, and company governance.',
    departmentName: 'Management',
    level: 'Executive',
    minSalary: 60000,
    maxSalary: 180000,
    status: 'Active',
  },
  {
    code: 'DES-008',
    name: 'Operations Associate',
    description: 'Coordinates internal workflows, vendor follow-ups, and office operations.',
    departmentName: 'Operations',
    level: 'Junior',
    minSalary: 22000,
    maxSalary: 38000,
    status: 'Active',
  },
  {
    code: 'DES-009',
    name: 'Marketing Executive',
    description: 'Executes campaigns, brand messaging, and collateral updates.',
    departmentName: 'Marketing',
    level: 'Mid',
    minSalary: 26000,
    maxSalary: 46000,
    status: 'Active',
  },
];

function buildPresetPermissionKeys(level) {
  const keys = [];
  for (const mod of PERMISSION_MODULES) {
    let actions = [];
    if (level === 'admin') {
      actions = PERMISSION_ACTIONS;
    } else if (level === 'hr') {
      actions = ['User Management', 'Settings'].includes(mod)
        ? ['View']
        : ['Finance & Payroll'].includes(mod)
          ? ['View', 'Create', 'Edit', 'Export']
          : ['Audit Logs'].includes(mod)
            ? ['View']
            : ['View', 'Create', 'Edit', 'Approve', 'Export'];
    } else if (level === 'finance') {
      actions = ['Finance & Payroll', 'Reports & Analytics'].includes(mod)
        ? ['View', 'Create', 'Edit', 'Approve', 'Export']
        : ['Dashboard', 'Attendance', 'Employee Management', 'Announcements'].includes(mod)
          ? ['View']
          : [];
    } else if (level === 'manager') {
      actions = ['Dashboard', 'Attendance', 'Leave Management', 'Tasks & Projects'].includes(mod)
        ? ['View', 'Create', 'Edit', 'Approve']
        : ['Employee Management', 'Departments', 'Designations', 'Reports & Analytics', 'Announcements'].includes(mod)
          ? ['View']
          : [];
    } else {
      actions = ['Dashboard', 'Attendance', 'Leave Management', 'Tasks & Projects'].includes(mod)
        ? ['View', 'Create']
        : mod === 'Announcements'
          ? ['View']
          : [];
    }
    for (const action of actions) {
      keys.push(`${mod}:${action}`);
    }
  }
  return keys;
}

const DEFAULT_ROLES = [
  {
    code: 'ROL-001',
    name: 'Managing Director',
    systemRole: 'admin',
    description: 'Executive oversight across all HRMS modules, finance, and governance.',
    isSystem: true,
    preset: 'admin',
  },
  {
    code: 'ROL-002',
    name: 'Admin',
    systemRole: 'admin',
    description: 'Full administrative access to organisation configuration, users, and audits.',
    isSystem: true,
    preset: 'admin',
  },
  {
    code: 'ROL-003',
    name: 'HR Manager',
    systemRole: 'hr',
    description: 'Leads HR operations, employee lifecycle, leave approvals, and payroll prep.',
    isSystem: false,
    preset: 'hr',
  },
  {
    code: 'ROL-004',
    name: 'HR Executive',
    systemRole: 'hr',
    description: 'Manages daily onboarding, employee directory, attendance, and leave tracking.',
    isSystem: true,
    preset: 'hr',
  },
  {
    code: 'ROL-005',
    name: 'Department Manager',
    systemRole: 'hr',
    description: 'Oversees team attendance, leave approvals, and task progress within department.',
    isSystem: false,
    preset: 'manager',
  },
  {
    code: 'ROL-006',
    name: 'Finance Manager',
    systemRole: 'hr',
    description: 'Reviews payroll summaries, project milestones, payouts, and financial reports.',
    isSystem: false,
    preset: 'finance',
  },
  {
    code: 'ROL-007',
    name: 'Employee',
    systemRole: 'user',
    description: 'Standard self-service portal access for attendance, leaves, tasks, and payslips.',
    isSystem: true,
    preset: 'employee',
  },
];

function extractNumericSuffix(code, prefix) {
  const match = String(code || '').match(new RegExp(`^${prefix}-(\\d+)$`, 'i'));
  return match ? Number(match[1]) : 0;
}

function formatCode(prefix, num) {
  return `${prefix}-${String(num).padStart(3, '0')}`;
}

function normalizeLabel(value) {
  return String(value || '').trim().replace(/\s+/g, ' ');
}

function findNextUniqueCode(usedCodes, prefix) {
  let maxNum = 0;
  for (const code of usedCodes) {
    const n = extractNumericSuffix(code, prefix);
    if (n > maxNum) maxNum = n;
  }
  let candidateNum = maxNum + 1;
  while (usedCodes.has(formatCode(prefix, candidateNum))) {
    candidateNum += 1;
  }
  const code = formatCode(prefix, candidateNum);
  usedCodes.add(code);
  return code;
}

async function runPhase6Backfill(prisma) {
  const summary = {
    departmentsCreated: 0,
    designationsCreated: 0,
    permissionsCreated: 0,
    rolesCreated: 0,
    rolePermissionsEnsured: 0,
    usersLinked: 0,
    invitationsLinked: 0,
    departmentHeadsLinked: 0,
  };

  // 1. Seed default Departments (skip existing by case-insensitive name)
  const existingDepts = await prisma.department.findMany();
  const deptByLowerName = new Map(existingDepts.map((d) => [d.name.toLowerCase(), d]));
  const usedDeptCodes = new Set(existingDepts.map((d) => d.code.toUpperCase()));

  for (const dept of DEFAULT_DEPARTMENTS) {
    const key = dept.name.toLowerCase();
    if (deptByLowerName.has(key)) continue;
    const code = usedDeptCodes.has(dept.code)
      ? findNextUniqueCode(usedDeptCodes, 'DEP')
      : (usedDeptCodes.add(dept.code), dept.code);
    const created = await prisma.department.create({
      data: {
        code,
        name: dept.name,
        description: dept.description,
        budget: dept.budget,
        status: dept.status,
      },
    });
    deptByLowerName.set(key, created);
    summary.departmentsCreated += 1;
  }

  // Ensure any legacy department strings on Users / Invitations also exist
  const users = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
      role: true,
      department: true,
      jobTitle: true,
      departmentId: true,
      designationId: true,
      customRoleId: true,
    },
  });

  const invitations = await prisma.invitation.findMany({
    select: {
      id: true,
      department: true,
      jobTitle: true,
      departmentId: true,
      designationId: true,
    },
  });

  const legacyDeptNames = new Set();
  for (const u of users) {
    const clean = normalizeLabel(u.department);
    if (clean) legacyDeptNames.add(clean);
  }
  for (const inv of invitations) {
    const clean = normalizeLabel(inv.department);
    if (clean) legacyDeptNames.add(clean);
  }

  for (const name of legacyDeptNames) {
    const key = name.toLowerCase();
    if (deptByLowerName.has(key)) continue;
    const code = findNextUniqueCode(usedDeptCodes, 'DEP');
    const created = await prisma.department.create({
      data: {
        code,
        name,
        description: 'Auto-created from legacy employee/invitation records during Phase 6 backfill.',
        budget: 0,
        status: 'Active',
      },
    });
    deptByLowerName.set(key, created);
    summary.departmentsCreated += 1;
  }

  // 2. Seed default Designations (unique per [departmentId, name])
  const existingDesigs = await prisma.designation.findMany();
  const desigByKey = new Map(
    existingDesigs.map((d) => [`${d.departmentId}:${d.name.toLowerCase()}`, d])
  );
  const usedDesigCodes = new Set(existingDesigs.map((d) => d.code.toUpperCase()));

  for (const desig of DEFAULT_DESIGNATIONS) {
    const dept = deptByLowerName.get(desig.departmentName.toLowerCase());
    if (!dept) continue;
    const mapKey = `${dept.id}:${desig.name.toLowerCase()}`;
    if (desigByKey.has(mapKey)) continue;
    const code = usedDesigCodes.has(desig.code)
      ? findNextUniqueCode(usedDesigCodes, 'DES')
      : (usedDesigCodes.add(desig.code), desig.code);
    const created = await prisma.designation.create({
      data: {
        code,
        name: desig.name,
        description: desig.description,
        departmentId: dept.id,
        level: desig.level,
        minSalary: desig.minSalary,
        maxSalary: desig.maxSalary,
        status: desig.status,
      },
    });
    desigByKey.set(mapKey, created);
    summary.designationsCreated += 1;
  }

  // Ensure any legacy jobTitle strings paired with departments exist as Designations
  const ensureDesignation = async (dept, rawTitle) => {
    const title = normalizeLabel(rawTitle);
    if (!dept || !title) return null;
    const mapKey = `${dept.id}:${title.toLowerCase()}`;
    if (desigByKey.has(mapKey)) return desigByKey.get(mapKey);
    const code = findNextUniqueCode(usedDesigCodes, 'DES');
    const created = await prisma.designation.create({
      data: {
        code,
        name: title,
        description: 'Auto-created from legacy employee/invitation records during Phase 6 backfill.',
        departmentId: dept.id,
        level: 'Mid',
        minSalary: 0,
        maxSalary: 0,
        status: 'Active',
      },
    });
    desigByKey.set(mapKey, created);
    summary.designationsCreated += 1;
    return created;
  };

  // 3. Seed 12 x 7 = 84 Permissions
  const existingPerms = await prisma.permission.findMany();
  const permByKey = new Map(existingPerms.map((p) => [p.key, p]));

  for (const mod of PERMISSION_MODULES) {
    for (const action of PERMISSION_ACTIONS) {
      const key = `${mod}:${action}`;
      if (permByKey.has(key)) continue;
      const created = await prisma.permission.create({
        data: {
          module: mod,
          action,
          key,
          description: `Allows ${action} access on ${mod}`,
        },
      });
      permByKey.set(key, created);
      summary.permissionsCreated += 1;
    }
  }

  // 4. Seed 7 default RoleDefinitions + default RolePermission links (idempotent)
  const existingRoles = await prisma.roleDefinition.findMany();
  const roleByLowerName = new Map(existingRoles.map((r) => [r.name.toLowerCase(), r]));
  const usedRoleCodes = new Set(existingRoles.map((r) => r.code.toUpperCase()));

  for (const role of DEFAULT_ROLES) {
    const key = role.name.toLowerCase();
    let roleRec = roleByLowerName.get(key);
    let roleWasCreated = false;
    if (!roleRec) {
      const code = usedRoleCodes.has(role.code)
        ? findNextUniqueCode(usedRoleCodes, 'ROL')
        : (usedRoleCodes.add(role.code), role.code);
      roleRec = await prisma.roleDefinition.create({
        data: {
          code,
          name: role.name,
          systemRole: role.systemRole,
          description: role.description,
          isSystem: role.isSystem,
          status: 'Active',
        },
      });
      roleByLowerName.set(key, roleRec);
      roleWasCreated = true;
      summary.rolesCreated += 1;
    }

    // Only populate preset RolePermission rows when the role is newly created or has zero mappings
    // (preserves operator-customized permission matrices on re-runs).
    const existingCount = roleWasCreated
      ? 0
      : await prisma.rolePermission.count({ where: { roleId: roleRec.id } });

    if (roleWasCreated || existingCount === 0) {
      const permKeys = buildPresetPermissionKeys(role.preset);
      const data = permKeys
        .map((k) => permByKey.get(k))
        .filter(Boolean)
        .map((perm) => ({ roleId: roleRec.id, permissionId: perm.id }));

      if (data.length > 0) {
        const res = await prisma.rolePermission.createMany({
          data,
          skipDuplicates: true,
        });
        summary.rolePermissionsEnsured += res.count || 0;
      }
    } else if (summary.permissionsCreated > 0 && role.isSystem) {
      // Idempotently grant newly added Phase 7.1+ permissions to built-in system roles
      // only when new Permission rows were created, without overwriting existing custom grants.
      const permKeys = buildPresetPermissionKeys(role.preset).filter((k) =>
        k.startsWith('Announcements:')
      );
      const data = permKeys
        .map((k) => permByKey.get(k))
        .filter(Boolean)
        .map((perm) => ({ roleId: roleRec.id, permissionId: perm.id }));

      if (data.length > 0) {
        const res = await prisma.rolePermission.createMany({
          data,
          skipDuplicates: true,
        });
        summary.rolePermissionsEnsured += res.count || 0;
      }
    }
  }

  // 5. Link existing Users' NULL foreign keys without modifying legacy string/enum columns
  const mdRole = roleByLowerName.get('managing director');
  const adminRole = roleByLowerName.get('admin');
  const hrRole = roleByLowerName.get('hr executive');
  const employeeRole = roleByLowerName.get('employee');

  for (const u of users) {
    const updates = {};
    const deptKey = normalizeLabel(u.department || 'General').toLowerCase();
    const dept = deptByLowerName.get(deptKey) || deptByLowerName.get('other') || null;

    if (u.departmentId === null && dept) {
      updates.departmentId = dept.id;
    }

    if (u.designationId === null && dept) {
      const desig = await ensureDesignation(dept, u.jobTitle || 'Employee');
      if (desig) updates.designationId = desig.id;
    }

    if (u.customRoleId === null) {
      let targetRole = employeeRole;
      if (u.role === 'admin') {
        targetRole = u.email?.toLowerCase().startsWith('admin@') ? (mdRole || adminRole) : (adminRole || mdRole);
      } else if (u.role === 'hr') {
        targetRole = hrRole;
      }
      if (targetRole) updates.customRoleId = targetRole.id;
    }

    if (Object.keys(updates).length > 0) {
      await prisma.user.update({
        where: { id: u.id },
        data: updates,
      });
      summary.usersLinked += 1;
    }
  }

  // 6. Link existing Invitations' NULL foreign keys without modifying legacy fields
  for (const inv of invitations) {
    const updates = {};
    const deptClean = normalizeLabel(inv.department);
    const dept = deptClean ? deptByLowerName.get(deptClean.toLowerCase()) || null : null;

    if (inv.departmentId === null && dept) {
      updates.departmentId = dept.id;
    }
    if (inv.designationId === null && dept && normalizeLabel(inv.jobTitle)) {
      const desig = await ensureDesignation(dept, inv.jobTitle);
      if (desig) updates.designationId = desig.id;
    }

    if (Object.keys(updates).length > 0) {
      await prisma.invitation.update({
        where: { id: inv.id },
        data: updates,
      });
      summary.invitationsLinked += 1;
    }
  }

  // 7. Assign Department heads only when headId is NULL and a matching active user exists
  const freshDepts = await prisma.department.findMany({ where: { headId: null } });
  const freshUsers = await prisma.user.findMany({
    where: { employmentStatus: { not: 'exited' } },
    orderBy: { id: 'asc' },
    select: { id: true, departmentId: true, role: true },
  });

  for (const dept of freshDepts) {
    const deptUsers = freshUsers.filter((u) => u.departmentId === dept.id);
    if (deptUsers.length === 0) continue;
    const preferredHead =
      deptUsers.find((u) => u.role === 'admin') ||
      deptUsers.find((u) => u.role === 'hr') ||
      deptUsers[0];
    if (preferredHead) {
      await prisma.department.update({
        where: { id: dept.id },
        data: { headId: preferredHead.id },
      });
      summary.departmentHeadsLinked += 1;
    }
  }

  return summary;
}

if (require.main === module) {
  const prisma = require('../src/config/db');
  runPhase6Backfill(prisma)
    .then((summary) => {
      console.log('Phase 6 backfill completed:', summary);
    })
    .catch((err) => {
      console.error('Phase 6 backfill error:', err);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}

module.exports = {
  PERMISSION_MODULES,
  PERMISSION_ACTIONS,
  DEFAULT_DEPARTMENTS,
  DEFAULT_DESIGNATIONS,
  DEFAULT_ROLES,
  buildPresetPermissionKeys,
  runPhase6Backfill,
};
