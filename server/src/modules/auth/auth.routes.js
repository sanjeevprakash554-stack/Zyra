const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../../config/db');
const ENV = require('../../config/env');
const asyncHandler = require('../../utils/asyncHandler');
const authMiddleware = require('../../middleware/auth.middleware');
const { formatEmployeeCode } = require('../../utils/payroll');

const router = express.Router();

const DEFAULT_ONBOARDING_TASKS = [
  { title: 'Upload government ID proof & resume', category: 'Documents' },
  { title: 'Submit bank account & PAN details', category: 'Documents' },
  { title: 'Generate official Employee ID', category: 'Identity' },
  { title: 'Read & acknowledge company rules and policies', category: 'Rules' },
];

async function ensureOnboardingAndCode(userId, policiesAccepted = false) {
  const existingUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { employeeCode: true, onboardingTasks: { select: { id: true } } },
  });
  const updates = {};
  if (!existingUser?.employeeCode) {
    updates.employeeCode = formatEmployeeCode(userId);
  }
  if (policiesAccepted) {
    updates.policiesAcceptedAt = new Date();
  }
  if (Object.keys(updates).length) {
    await prisma.user.update({ where: { id: userId }, data: updates });
  }
  if (!existingUser?.onboardingTasks?.length) {
    await prisma.onboardingTask.createMany({
      data: DEFAULT_ONBOARDING_TASKS.map((t) => ({
        userId,
        title: t.title,
        category: t.category,
        completed: t.category === 'Identity' || (t.category === 'Rules' && policiesAccepted),
        completedAt:
          t.category === 'Identity' || (t.category === 'Rules' && policiesAccepted) ? new Date() : null,
      })),
    });
  }
}

router.post(
  '/register-org',
  asyncHandler(async (req, res) => {
    const { orgName, adminName, email, password } = req.body;
    if (!orgName?.trim() || !adminName?.trim() || !email?.trim() || !password) {
      return res.status(400).json({ error: 'Organization name, admin name, email and password are required' });
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Enter a valid work email address' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await prisma.user.create({
      data: {
        fullName: adminName.trim(),
        organizationName: orgName.trim(),
        email: cleanEmail,
        passwordHash,
        role: 'admin',
        department: 'Management',
        jobTitle: 'Founder / Admin',
        employmentStatus: 'active',
        policiesAcceptedAt: new Date(),
      },
    });
    const user = await prisma.user.update({
      where: { id: created.id },
      data: { employeeCode: formatEmployeeCode(created.id) },
    });

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, fullName: user.fullName },
      ENV.JWT_SECRET,
      { expiresIn: ENV.JWT_EXPIRES_IN }
    );

    return res.status(201).json({
      token,
      organizationName: user.organizationName,
      user: {
        id: user.id,
        employeeCode: user.employeeCode,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        department: user.department,
        jobTitle: user.jobTitle,
      },
    });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, fullName: user.fullName },
      ENV.JWT_SECRET,
      { expiresIn: ENV.JWT_EXPIRES_IN }
    );

    return res.json({
      token,
      user: {
        id: user.id,
        employeeCode: user.employeeCode || formatEmployeeCode(user.id),
        fullName: user.fullName,
        organizationName: user.organizationName,
        email: user.email,
        role: user.role,
        department: user.department,
        jobTitle: user.jobTitle,
      },
    });
  })
);

router.post(
  '/invite/complete',
  asyncHandler(async (req, res) => {
    const {
      token,
      password,
      fullName,
      jobTitle,
      department,
      phone = '',
      address = '',
      emergencyContact = '',
      policiesAccepted = false,
    } = req.body;
    if (!token || !password) {
      return res.status(400).json({ error: 'Token and password are required' });
    }

    const invite = await prisma.invitation.findUnique({ where: { token } });
    if (!invite || invite.status !== 'Pending' || invite.expiresAt < new Date()) {
      return res.status(400).json({ error: 'Invalid or expired invitation token' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const derivedName = fullName?.trim() || invite.email.split('@')[0];

    const user = await prisma.user.upsert({
      where: { email: invite.email },
      update: {
        fullName: derivedName,
        passwordHash,
        jobTitle: invite.access === 'admin' ? 'Workspace Administrator' : jobTitle || 'Employee',
        department: invite.access === 'admin' ? 'Administration' : department || 'General',
        phone: String(phone || ''),
        address: String(address || ''),
        emergencyContact: String(emergencyContact || ''),
        employmentStatus: 'active',
      },
      create: {
        fullName: derivedName,
        email: invite.email,
        passwordHash,
        role: invite.access,
        monthlySalary: invite.monthlySalary,
        jobTitle: invite.access === 'admin' ? 'Workspace Administrator' : jobTitle || 'Employee',
        department: invite.access === 'admin' ? 'Administration' : department || 'General',
        phone: String(phone || ''),
        address: String(address || ''),
        emergencyContact: String(emergencyContact || ''),
        employmentStatus: 'active',
      },
    });

    await ensureOnboardingAndCode(user.id, Boolean(policiesAccepted));

    await prisma.invitation.update({
      where: { id: invite.id },
      data: {
        status: 'Completed',
        jobTitle: user.jobTitle,
        department: user.department,
      },
    });

    return res.status(201).json({ message: 'Registration completed', email: user.email, role: user.role });
  })
);

router.get(
  '/me',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        employeeCode: true,
        fullName: true,
        organizationName: true,
        email: true,
        role: true,
        department: true,
        jobTitle: true,
        phone: true,
        policiesAcceptedAt: true,
      },
    });
    return res.json({ user });
  })
);

module.exports = router;
