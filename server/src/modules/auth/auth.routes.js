const express = require('express');
const bcrypt = require('bcryptjs');
const prisma = require('../../config/db');
const ENV = require('../../config/env');
const asyncHandler = require('../../utils/asyncHandler');
const authMiddleware = require('../../middleware/auth.middleware');
const { formatEmployeeCode } = require('../../utils/payroll');
const { createRateLimiter } = require('../../middleware/rateLimit.middleware');
const { generatePasswordResetToken, hashToken } = require('../../utils/token');
const {
  createUserSession,
  revokeSessionById,
  revokeAllUserSessions,
} = require('../../utils/session');
const { sendPasswordResetEmail } = require('../../utils/mailer');
const { writeAuditLog, logSecurityAudit } = require('../../utils/audit');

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

const resetRequestLimiter = createRateLimiter({
  windowMs: ENV.RESET_RATE_LIMIT_WINDOW_MS,
  max: ENV.RESET_RATE_LIMIT_MAX,
  keyPrefix: 'pw-reset-req',
});

const resetActionLimiter = createRateLimiter({
  windowMs: ENV.RESET_RATE_LIMIT_WINDOW_MS,
  max: ENV.RESET_RATE_LIMIT_MAX * 2,
  keyPrefix: 'pw-reset-act',
});

const GENERIC_RESET_MESSAGE =
  'If an active account matches that email address, a password reset link will be sent.';

router.post(
  '/register-org',
  asyncHandler(async (req, res) => {
    const { orgName, adminName, email, password } = req.body;
    if (!orgName?.trim() || !adminName?.trim() || !email?.trim() || !password) {
      return res.status(400).json({ error: 'Organization name, admin name, email and password are required' });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const now = new Date();
    const { user: createdUser, token } = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          fullName: adminName.trim(),
          organizationName: orgName.trim(),
          email: cleanEmail,
          passwordHash,
          role: 'admin',
          department: 'Management',
          jobTitle: 'Founder / Admin',
          employmentStatus: 'active',
          policiesAcceptedAt: now,
          lastLoginAt: now,
        },
      });
      const updatedWithCode = await tx.user.update({
        where: { id: created.id },
        data: { employeeCode: formatEmployeeCode(created.id) },
      });
      const sessionRes = await createUserSession(updatedWithCode, req, tx);
      await writeAuditLog(
        {
          req,
          actor: updatedWithCode,
          module: 'Auth',
          action: 'Register Org',
          target: updatedWithCode.organizationName,
          entityType: 'Organization',
          recordId: updatedWithCode.id,
          description: 'Created new organization and initial Admin account',
          afterState: {
            email: updatedWithCode.email,
            role: updatedWithCode.role,
            organizationName: updatedWithCode.organizationName,
          },
        },
        tx
      );
      return { user: updatedWithCode, token: sessionRes.token };
    });
    const user = createdUser;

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
        lastLoginAt: user.lastLoginAt,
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
      await logSecurityAudit({
        req,
        actor: { fullName: 'Anonymous', email: email.trim().toLowerCase(), role: 'unknown' },
        module: 'Auth',
        action: 'Login Failed',
        target: email.trim().toLowerCase(),
        entityType: 'Auth',
        description: 'Failed login attempt (unknown email)',
        status: 'failure',
      });
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      await logSecurityAudit({
        req,
        actor: { id: user.id, fullName: user.fullName, email: user.email, role: user.role },
        module: 'Auth',
        action: 'Login Failed',
        target: user.email,
        entityType: 'User',
        recordId: user.id,
        description: 'Failed login attempt (invalid password)',
        status: 'failure',
      });
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    if (user.employmentStatus === 'exited') {
      await logSecurityAudit({
        req,
        actor: { id: user.id, fullName: user.fullName, email: user.email, role: user.role },
        module: 'Security',
        action: 'Login Blocked',
        target: user.email,
        entityType: 'User',
        recordId: user.id,
        description: 'Deactivated/exited account login rejected',
        status: 'failure',
      });
      return res.status(403).json({
        error: 'This account has been deactivated. Contact your administrator.',
      });
    }

    const now = new Date();
    const { updatedUser, token } = await prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: user.id },
        data: { lastLoginAt: now },
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          department: true,
          jobTitle: true,
          lastLoginAt: true,
        },
      });
      const sessionRes = await createUserSession(updated, req, tx);
      await writeAuditLog(
        {
          req,
          actor: updated,
          module: 'Auth',
          action: 'Login',
          target: updated.email,
          entityType: 'User',
          recordId: updated.id,
          description: 'User authenticated successfully',
          beforeState: { lastLoginAt: user.lastLoginAt || null },
          afterState: { lastLoginAt: now },
        },
        tx
      );
      return { updatedUser: updated, token: sessionRes.token };
    });

    return res.json({
      token,
      user: {
        ...updatedUser,
        organizationName: user.organizationName,
        employeeCode: user.employeeCode || formatEmployeeCode(user.id),
      },
    });
  })
);

router.post(
  '/logout',
  authMiddleware,
  asyncHandler(async (req, res) => {
    await revokeSessionById(req.user.sid, req.user.id);
    await logSecurityAudit({
      req,
      actor: req.user,
      module: 'Auth',
      action: 'Logout',
      target: req.user.email,
      entityType: 'UserSession',
      recordId: req.user.id,
      description: 'User signed out and current session was revoked',
    });
    return res.json({ loggedOut: true });
  })
);

router.get(
  '/session',
  authMiddleware,
  asyncHandler(async (req, res) => {
    return res.json({
      valid: true,
      session: {
        sessionId: req.session.sessionId,
        createdAt: req.session.createdAt,
        expiresAt: req.session.expiresAt,
      },
      user: {
        id: req.user.id,
        fullName: req.user.fullName,
        email: req.user.email,
        role: req.user.role,
      },
    });
  })
);

router.post(
  '/password-reset/request',
  resetRequestLimiter,
  asyncHandler(async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'A valid email address is required' });
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, fullName: true, email: true, role: true, employmentStatus: true },
    });

    // Prevent account enumeration: always return the same generic 200 response
    if (!user || user.employmentStatus === 'exited') {
      return res.json({ requested: true, message: GENERIC_RESET_MESSAGE });
    }

    const { rawToken, tokenHash } = generatePasswordResetToken();
    const expiresAt = new Date(Date.now() + ENV.RESET_TOKEN_TTL_MINUTES * 60 * 1000);

    await prisma.$transaction(async (tx) => {
      // Invalidate any previously issued unused tokens for this user
      await tx.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      await tx.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });
    });

    // Fire SMTP email (never log rawToken or reset URL; never expose token in response)
    const mailResult = await sendPasswordResetEmail({
      to: user.email,
      recipientName: user.fullName,
      rawToken,
      expiresMinutes: ENV.RESET_TOKEN_TTL_MINUTES,
    });

    if (!mailResult.sent) {
      // Still return generic message to avoid account enumeration while logging failure code only
      console.warn('Password reset email was not delivered:', mailResult.reason);
    }

    await logSecurityAudit({
      req,
      actor: { id: user.id, fullName: user.fullName, email: user.email, role: user.role },
      module: 'Security',
      action: 'Password Reset Requested',
      target: user.email,
      entityType: 'PasswordResetToken',
      recordId: user.id,
      description: mailResult.sent
        ? 'Password reset token hashed and email dispatched'
        : `Password reset token hashed; email not delivered (${mailResult.reason})`,
      metadata: { emailSent: Boolean(mailResult.sent), deliveryStatus: mailResult.sent ? 'sent' : mailResult.reason },
    });

    return res.json({
      requested: true,
      message: GENERIC_RESET_MESSAGE,
    });
  })
);

router.get(
  '/password-reset/validate',
  resetActionLimiter,
  asyncHandler(async (req, res) => {
    const rawToken = String(req.query?.token || '').trim();
    if (!rawToken || rawToken.length < 32) {
      return res.status(400).json({ valid: false, error: 'Invalid password reset token' });
    }

    const tokenHash = hashToken(rawToken);
    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { id: true, expiresAt: true, usedAt: true },
    });

    if (!record || record.usedAt || new Date(record.expiresAt).getTime() <= Date.now()) {
      return res.status(400).json({ valid: false, error: 'Reset link is invalid or has expired' });
    }

    return res.json({ valid: true, expiresAt: record.expiresAt });
  })
);

router.post(
  '/password-reset/confirm',
  resetActionLimiter,
  asyncHandler(async (req, res) => {
    const rawToken = String(req.body?.token || '').trim();
    const newPassword = String(req.body?.password || '');

    if (!rawToken || rawToken.length < 32) {
      return res.status(400).json({ error: 'Invalid password reset token' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters long' });
    }

    const tokenHash = hashToken(rawToken);
    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: {
        user: { select: { id: true, fullName: true, email: true, role: true, employmentStatus: true } },
      },
    });

    if (!record || record.usedAt || new Date(record.expiresAt).getTime() <= Date.now()) {
      await logSecurityAudit({
        req,
        actor: { fullName: 'Anonymous', role: 'unknown' },
        module: 'Security',
        action: 'Password Reset Failed',
        target: 'PasswordResetToken',
        entityType: 'PasswordResetToken',
        description: 'Attempted password reset with invalid, expired, or reused token',
        status: 'failure',
      });
      return res.status(400).json({ error: 'Reset link is invalid or has expired' });
    }
    if (!record.user || record.user.employmentStatus === 'exited') {
      return res.status(403).json({ error: 'Account is deactivated' });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      // Atomic single-use consumption check inside transaction
      const consumed = await tx.passwordResetToken.updateMany({
        where: { id: record.id, usedAt: null },
        data: { usedAt: now },
      });
      if (consumed.count === 0) {
        const err = new Error('Reset link has already been used');
        err.status = 400;
        throw err;
      }

      // Invalidate any other outstanding reset tokens for this user
      await tx.passwordResetToken.updateMany({
        where: { userId: record.userId, usedAt: null },
        data: { usedAt: now },
      });

      await tx.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      });

      // Security: revoke all active sessions after password reset
      const revoked = await revokeAllUserSessions(record.userId, record.userId, tx);

      await writeAuditLog(
        {
          req,
          actor: {
            id: record.user.id,
            fullName: record.user.fullName,
            email: record.user.email,
            role: record.user.role,
          },
          module: 'Security',
          action: 'Password Reset Completed',
          target: record.user.email,
          entityType: 'User',
          recordId: record.user.id,
          description: 'Password updated via one-time reset token; all active sessions revoked',
          metadata: { revokedSessions: revoked?.count ?? 0 },
        },
        tx
      );
    });

    return res.json({
      reset: true,
      message: 'Your password has been reset. Please sign in with your new password.',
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
        lastLoginAt: true,
      },
    });
    return res.json({ user });
  })
);

module.exports = router;
