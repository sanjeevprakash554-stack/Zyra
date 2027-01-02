const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const prisma = require('../../config/db');
const asyncHandler = require('../../utils/asyncHandler');
const authMiddleware = require('../../middleware/auth.middleware');
const roleMiddleware = require('../../middleware/role.middleware');
const { formatEmployeeCode } = require('../../utils/payroll');

const router = express.Router();
router.use(authMiddleware, roleMiddleware('admin'));

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_ALLOWED_REGEX = /^[+\d\s\-()]+$/;

function parsePositiveInt(value) {
  const num = Number(value);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function validatePhone(phone) {
  const clean = String(phone || '').trim();
  if (!clean) return { valid: false, error: 'Mobile number is required' };
  const digits = clean.replace(/\D/g, '');
  if (!PHONE_ALLOWED_REGEX.test(clean) || digits.length < 7 || digits.length > 15) {
    return { valid: false, error: 'Enter a valid mobile number (7 to 15 digits)' };
  }
  return { valid: true, value: clean };
}

function isUniqueConstraintError(err) {
  return err?.code === 'P2002';
}

function makeCode(prefix, name) {
  const slug = String(name || 'item')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 14) || 'ITEM';
  return `${prefix}-${slug}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

async function getAdminOrgName(userId) {
  const admin = await prisma.user.findUnique({
    where: { id: userId },
    select: { organizationName: true },
  });
  return admin?.organizationName || 'Zyra';
}

function selectSafeUser() {
  return {
    id: true,
    employeeCode: true,
    fullName: true,
    email: true,
    phone: true,
    role: true,
    department: true,
    jobTitle: true,
    departmentId: true,
    teamId: true,
    designationId: true,
    departmentRef: { select: { id: true, name: true } },
    teamRef: { select: { id: true, name: true, departmentId: true } },
    designationRef: { select: { id: true, name: true } },
    createdAt: true,
  };
}

function formatQuestionnaireUser(u) {
  return {
    id: u.id,
    employeeCode: u.employeeCode || formatEmployeeCode(u.id),
    fullName: u.fullName,
    email: u.email,
    phone: u.phone || '',
    role: u.role,
    departmentId: u.departmentId,
    departmentName: u.departmentRef?.name || u.department || '',
    teamId: u.teamId,
    teamName: u.teamRef?.name || '',
    designationId: u.designationId,
    designationName: u.designationRef?.name || u.jobTitle || '',
    createdAt: u.createdAt,
  };
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const orgName = await getAdminOrgName(req.user.id);
    const [departments, teams, designations, users] = await Promise.all([
      prisma.department.findMany({
        where: { organizationName: orgName },
        include: { _count: { select: { teams: true, users: true } } },
        orderBy: { name: 'asc' },
      }),
      prisma.team.findMany({
        where: { organizationName: orgName },
        include: {
          department: { select: { id: true, name: true } },
          _count: { select: { users: true } },
        },
        orderBy: { name: 'asc' },
      }),
      prisma.designation.findMany({
        where: { organizationName: orgName },
        include: { _count: { select: { users: true } } },
        orderBy: { name: 'asc' },
      }),
      prisma.user.findMany({
        where: { organizationName: orgName, role: 'user' },
        select: selectSafeUser(),
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return res.json({
      organizationName: orgName,
      departments,
      teams,
      designations,
      users: users.map(formatQuestionnaireUser),
    });
  })
);

/* --- Departments --- */

router.get(
  '/departments',
  asyncHandler(async (req, res) => {
    const orgName = await getAdminOrgName(req.user.id);
    const departments = await prisma.department.findMany({
      where: { organizationName: orgName },
      include: { _count: { select: { teams: true, users: true } } },
      orderBy: { name: 'asc' },
    });
    return res.json({ departments });
  })
);

router.post(
  '/departments',
  asyncHandler(async (req, res) => {
    const name = String(req.body?.name || '').trim();
    if (!name) {
      return res.status(400).json({ error: 'Department name is required' });
    }
    if (name.length > 100) {
      return res.status(400).json({ error: 'Department name must be 100 characters or fewer' });
    }

    const orgName = await getAdminOrgName(req.user.id);
    const duplicate = await prisma.department.findFirst({
      where: { organizationName: orgName, name: { equals: name, mode: 'insensitive' } },
      select: { id: true },
    });
    if (duplicate) {
      return res.status(409).json({ error: 'A department with this name already exists' });
    }

    try {
      const department = await prisma.department.create({
        data: { code: makeCode('DEPT', name), name, organizationName: orgName },
        include: { _count: { select: { teams: true, users: true } } },
      });
      return res.status(201).json({ department });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return res.status(409).json({ error: 'A department with this name already exists' });
      }
      throw err;
    }
  })
);

router.patch(
  '/departments/:id',
  asyncHandler(async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid department ID' });

    const name = String(req.body?.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Department name is required' });
    if (name.length > 100) {
      return res.status(400).json({ error: 'Department name must be 100 characters or fewer' });
    }

    const orgName = await getAdminOrgName(req.user.id);
    const existing = await prisma.department.findFirst({
      where: { id, organizationName: orgName },
    });
    if (!existing) return res.status(404).json({ error: 'Department not found' });

    const duplicate = await prisma.department.findFirst({
      where: {
        organizationName: orgName,
        id: { not: id },
        name: { equals: name, mode: 'insensitive' },
      },
      select: { id: true },
    });
    if (duplicate) {
      return res.status(409).json({ error: 'A department with this name already exists' });
    }

    try {
      const [department] = await prisma.$transaction([
        prisma.department.update({
          where: { id },
          data: { name },
          include: { _count: { select: { teams: true, users: true } } },
        }),
        prisma.user.updateMany({
          where: { departmentId: id, organizationName: orgName },
          data: { department: name },
        }),
      ]);
      return res.json({ department });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return res.status(409).json({ error: 'A department with this name already exists' });
      }
      throw err;
    }
  })
);

router.delete(
  '/departments/:id',
  asyncHandler(async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid department ID' });

    const orgName = await getAdminOrgName(req.user.id);
    const existing = await prisma.department.findFirst({
      where: { id, organizationName: orgName },
      include: { _count: { select: { teams: true, users: true } } },
    });
    if (!existing) return res.status(404).json({ error: 'Department not found' });

    if (existing._count.teams > 0) {
      return res.status(409).json({
        error: 'Cannot delete department while teams are associated with it. Delete or move those teams first.',
      });
    }
    if (existing._count.users > 0) {
      return res.status(409).json({
        error: 'Cannot delete department while users are assigned to it.',
      });
    }

    await prisma.department.delete({ where: { id } });
    return res.json({ deleted: true });
  })
);

/* --- Teams --- */

router.get(
  '/teams',
  asyncHandler(async (req, res) => {
    const orgName = await getAdminOrgName(req.user.id);
    const deptIdFilter = req.query.departmentId ? parsePositiveInt(req.query.departmentId) : null;
    if (req.query.departmentId && !deptIdFilter) {
      return res.status(400).json({ error: 'Invalid departmentId filter' });
    }

    const teams = await prisma.team.findMany({
      where: {
        organizationName: orgName,
        ...(deptIdFilter ? { departmentId: deptIdFilter } : {}),
      },
      include: {
        department: { select: { id: true, name: true } },
        _count: { select: { users: true } },
      },
      orderBy: { name: 'asc' },
    });
    return res.json({ teams });
  })
);

router.post(
  '/teams',
  asyncHandler(async (req, res) => {
    const name = String(req.body?.name || '').trim();
    const departmentId = parsePositiveInt(req.body?.departmentId);

    if (!name) return res.status(400).json({ error: 'Team name is required' });
    if (name.length > 100) {
      return res.status(400).json({ error: 'Team name must be 100 characters or fewer' });
    }
    if (!departmentId) return res.status(400).json({ error: 'Select a valid department' });

    const orgName = await getAdminOrgName(req.user.id);
    const department = await prisma.department.findFirst({
      where: { id: departmentId, organizationName: orgName },
    });
    if (!department) return res.status(404).json({ error: 'Department not found' });

    const duplicate = await prisma.team.findFirst({
      where: {
        organizationName: orgName,
        departmentId,
        name: { equals: name, mode: 'insensitive' },
      },
      select: { id: true },
    });
    if (duplicate) {
      return res.status(409).json({ error: 'A team with this name already exists in the selected department' });
    }

    try {
      const team = await prisma.team.create({
        data: { name, departmentId, organizationName: orgName },
        include: {
          department: { select: { id: true, name: true } },
          _count: { select: { users: true } },
        },
      });
      return res.status(201).json({ team });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return res.status(409).json({ error: 'A team with this name already exists in the selected department' });
      }
      throw err;
    }
  })
);

router.patch(
  '/teams/:id',
  asyncHandler(async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid team ID' });

    const orgName = await getAdminOrgName(req.user.id);
    const existing = await prisma.team.findFirst({
      where: { id, organizationName: orgName },
    });
    if (!existing) return res.status(404).json({ error: 'Team not found' });

    const name = req.body?.name !== undefined ? String(req.body.name).trim() : existing.name;
    const departmentId =
      req.body?.departmentId !== undefined
        ? parsePositiveInt(req.body.departmentId)
        : existing.departmentId;

    if (!name) return res.status(400).json({ error: 'Team name is required' });
    if (name.length > 100) {
      return res.status(400).json({ error: 'Team name must be 100 characters or fewer' });
    }
    if (!departmentId) return res.status(400).json({ error: 'Select a valid department' });

    const department = await prisma.department.findFirst({
      where: { id: departmentId, organizationName: orgName },
    });
    if (!department) return res.status(404).json({ error: 'Department not found' });

    const duplicate = await prisma.team.findFirst({
      where: {
        organizationName: orgName,
        departmentId,
        id: { not: id },
        name: { equals: name, mode: 'insensitive' },
      },
      select: { id: true },
    });
    if (duplicate) {
      return res.status(409).json({ error: 'A team with this name already exists in the selected department' });
    }

    try {
      const ops = [
        prisma.team.update({
          where: { id },
          data: { name, departmentId },
          include: {
            department: { select: { id: true, name: true } },
            _count: { select: { users: true } },
          },
        }),
      ];
      if (departmentId !== existing.departmentId) {
        ops.push(
          prisma.user.updateMany({
            where: { teamId: id, organizationName: orgName },
            data: { departmentId, department: department.name },
          })
        );
      }
      const [team] = await prisma.$transaction(ops);
      return res.json({ team });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return res.status(409).json({ error: 'A team with this name already exists in the selected department' });
      }
      throw err;
    }
  })
);

router.delete(
  '/teams/:id',
  asyncHandler(async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid team ID' });

    const orgName = await getAdminOrgName(req.user.id);
    const existing = await prisma.team.findFirst({
      where: { id, organizationName: orgName },
      include: { _count: { select: { users: true } } },
    });
    if (!existing) return res.status(404).json({ error: 'Team not found' });

    if (existing._count.users > 0) {
      return res.status(409).json({ error: 'Cannot delete team while users are assigned to it.' });
    }

    await prisma.team.delete({ where: { id } });
    return res.json({ deleted: true });
  })
);

/* --- Designations --- */

router.get(
  '/designations',
  asyncHandler(async (req, res) => {
    const orgName = await getAdminOrgName(req.user.id);
    const designations = await prisma.designation.findMany({
      where: { organizationName: orgName },
      include: { _count: { select: { users: true } } },
      orderBy: { name: 'asc' },
    });
    return res.json({ designations });
  })
);

router.post(
  '/designations',
  asyncHandler(async (req, res) => {
    const name = String(req.body?.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Designation name is required' });
    if (name.length > 100) {
      return res.status(400).json({ error: 'Designation name must be 100 characters or fewer' });
    }

    const orgName = await getAdminOrgName(req.user.id);
    const duplicate = await prisma.designation.findFirst({
      where: { organizationName: orgName, name: { equals: name, mode: 'insensitive' } },
      select: { id: true },
    });
    if (duplicate) {
      return res.status(409).json({ error: 'A designation with this name already exists' });
    }

    try {
      const designation = await prisma.designation.create({
        data: { code: makeCode('DESIG', name), name, organizationName: orgName },
        include: { _count: { select: { users: true } } },
      });
      return res.status(201).json({ designation });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return res.status(409).json({ error: 'A designation with this name already exists' });
      }
      throw err;
    }
  })
);

router.patch(
  '/designations/:id',
  asyncHandler(async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid designation ID' });

    const name = String(req.body?.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Designation name is required' });
    if (name.length > 100) {
      return res.status(400).json({ error: 'Designation name must be 100 characters or fewer' });
    }

    const orgName = await getAdminOrgName(req.user.id);
    const existing = await prisma.designation.findFirst({
      where: { id, organizationName: orgName },
    });
    if (!existing) return res.status(404).json({ error: 'Designation not found' });

    const duplicate = await prisma.designation.findFirst({
      where: {
        organizationName: orgName,
        id: { not: id },
        name: { equals: name, mode: 'insensitive' },
      },
      select: { id: true },
    });
    if (duplicate) {
      return res.status(409).json({ error: 'A designation with this name already exists' });
    }

    try {
      const [designation] = await prisma.$transaction([
        prisma.designation.update({
          where: { id },
          data: { name },
          include: { _count: { select: { users: true } } },
        }),
        prisma.user.updateMany({
          where: { designationId: id, organizationName: orgName },
          data: { jobTitle: name },
        }),
      ]);
      return res.json({ designation });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return res.status(409).json({ error: 'A designation with this name already exists' });
      }
      throw err;
    }
  })
);

router.delete(
  '/designations/:id',
  asyncHandler(async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid designation ID' });

    const orgName = await getAdminOrgName(req.user.id);
    const existing = await prisma.designation.findFirst({
      where: { id, organizationName: orgName },
      include: { _count: { select: { users: true } } },
    });
    if (!existing) return res.status(404).json({ error: 'Designation not found' });

    if (existing._count.users > 0) {
      return res.status(409).json({ error: 'Cannot delete designation while users are assigned to it.' });
    }

    await prisma.designation.delete({ where: { id } });
    return res.json({ deleted: true });
  })
);

/* --- User Registration --- */

router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const orgName = await getAdminOrgName(req.user.id);
    const users = await prisma.user.findMany({
      where: { organizationName: orgName, role: 'user' },
      select: selectSafeUser(),
      orderBy: { createdAt: 'desc' },
    });
    return res.json({ users: users.map(formatQuestionnaireUser) });
  })
);

router.post(
  '/users',
  asyncHandler(async (req, res) => {
    const fullName = String(req.body?.fullName || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phoneCheck = validatePhone(req.body?.phone);
    const departmentId = parsePositiveInt(req.body?.departmentId);
    const teamId = parsePositiveInt(req.body?.teamId);
    const designationId = parsePositiveInt(req.body?.designationId);

    if (!fullName) return res.status(400).json({ error: 'Name is required' });
    if (!email || !EMAIL_REGEX.test(email)) {
      return res.status(400).json({ error: 'Enter a valid email address' });
    }
    if (!phoneCheck.valid) return res.status(400).json({ error: phoneCheck.error });
    if (!departmentId) return res.status(400).json({ error: 'Department is required' });
    if (!teamId) return res.status(400).json({ error: 'Team is required' });
    if (!designationId) return res.status(400).json({ error: 'Designation is required' });

    const orgName = await getAdminOrgName(req.user.id);

    const existingEmail = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existingEmail) {
      return res.status(409).json({ error: 'A user with this email already exists' });
    }

    const [department, team, designation] = await Promise.all([
      prisma.department.findFirst({ where: { id: departmentId, organizationName: orgName } }),
      prisma.team.findFirst({ where: { id: teamId, organizationName: orgName } }),
      prisma.designation.findFirst({ where: { id: designationId, organizationName: orgName } }),
    ]);

    if (!department) return res.status(400).json({ error: 'Selected department was not found' });
    if (!team) return res.status(400).json({ error: 'Selected team was not found' });
    if (team.departmentId !== department.id) {
      return res.status(400).json({ error: 'Selected team does not belong to the chosen department' });
    }
    if (!designation) return res.status(400).json({ error: 'Selected designation was not found' });

    const randomPassword = crypto.randomBytes(32).toString('hex');
    const passwordHash = await bcrypt.hash(randomPassword, 10);

    try {
      const user = await prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            fullName,
            organizationName: orgName,
            email,
            passwordHash,
            role: 'user',
            department: department.name,
            jobTitle: designation.name,
            departmentId: department.id,
            teamId: team.id,
            designationId: designation.id,
            phone: phoneCheck.value,
            employmentStatus: 'active',
          },
        });
        return tx.user.update({
          where: { id: created.id },
          data: { employeeCode: formatEmployeeCode(created.id) },
          select: selectSafeUser(),
        });
      });

      return res.status(201).json({ user: formatQuestionnaireUser(user) });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return res.status(409).json({ error: 'A user with this email already exists' });
      }
      throw err;
    }
  })
);

router.patch(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid user ID' });

    const orgName = await getAdminOrgName(req.user.id);
    const existing = await prisma.user.findFirst({
      where: { id, organizationName: orgName, role: 'user' },
    });
    if (!existing) return res.status(404).json({ error: 'User not found' });

    const fullName =
      req.body?.fullName !== undefined ? String(req.body.fullName).trim() : existing.fullName;
    const email =
      req.body?.email !== undefined
        ? String(req.body.email).trim().toLowerCase()
        : existing.email;
    const phoneCheck =
      req.body?.phone !== undefined
        ? validatePhone(req.body.phone)
        : { valid: true, value: existing.phone || '' };
    const departmentId =
      req.body?.departmentId !== undefined
        ? parsePositiveInt(req.body.departmentId)
        : existing.departmentId;
    const teamId =
      req.body?.teamId !== undefined ? parsePositiveInt(req.body.teamId) : existing.teamId;
    const designationId =
      req.body?.designationId !== undefined
        ? parsePositiveInt(req.body.designationId)
        : existing.designationId;

    if (!fullName) return res.status(400).json({ error: 'Name is required' });
    if (!email || !EMAIL_REGEX.test(email)) {
      return res.status(400).json({ error: 'Enter a valid email address' });
    }
    if (!phoneCheck.valid) return res.status(400).json({ error: phoneCheck.error });
    if (!departmentId) return res.status(400).json({ error: 'Department is required' });
    if (!teamId) return res.status(400).json({ error: 'Team is required' });
    if (!designationId) return res.status(400).json({ error: 'Designation is required' });

    const duplicate = await prisma.user.findFirst({
      where: { email, id: { not: id } },
      select: { id: true },
    });
    if (duplicate) {
      return res.status(409).json({ error: 'A user with this email already exists' });
    }

    const [department, team, designation] = await Promise.all([
      prisma.department.findFirst({ where: { id: departmentId, organizationName: orgName } }),
      prisma.team.findFirst({ where: { id: teamId, organizationName: orgName } }),
      prisma.designation.findFirst({ where: { id: designationId, organizationName: orgName } }),
    ]);

    if (!department) return res.status(400).json({ error: 'Selected department was not found' });
    if (!team) return res.status(400).json({ error: 'Selected team was not found' });
    if (team.departmentId !== department.id) {
      return res.status(400).json({ error: 'Selected team does not belong to the chosen department' });
    }
    if (!designation) return res.status(400).json({ error: 'Selected designation was not found' });

    try {
      const updated = await prisma.user.update({
        where: { id },
        data: {
          fullName,
          email,
          phone: phoneCheck.value,
          departmentId: department.id,
          teamId: team.id,
          designationId: designation.id,
          department: department.name,
          jobTitle: designation.name,
        },
        select: selectSafeUser(),
      });
      return res.json({ user: formatQuestionnaireUser(updated) });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return res.status(409).json({ error: 'A user with this email already exists' });
      }
      throw err;
    }
  })
);

router.delete(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid user ID' });

    const orgName = await getAdminOrgName(req.user.id);
    const existing = await prisma.user.findFirst({
      where: { id, organizationName: orgName, role: 'user' },
      select: { id: true },
    });
    if (!existing) return res.status(404).json({ error: 'User not found' });

    await prisma.user.delete({ where: { id } });
    return res.json({ deleted: true });
  })
);

module.exports = router;
