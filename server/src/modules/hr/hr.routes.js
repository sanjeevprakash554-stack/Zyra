const express = require('express');
const multer = require('multer');
const XLSX = require('xlsx');
const prisma = require('../../config/db');
const ENV = require('../../config/env');
const asyncHandler = require('../../utils/asyncHandler');
const authMiddleware = require('../../middleware/auth.middleware');
const roleMiddleware = require('../../middleware/role.middleware');
const { generateInviteToken } = require('../../utils/token');
const { calculatePayableDays, calculateGrossSalary, deriveEmploymentStatus } = require('../../utils/payroll');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

router.use(authMiddleware);

router.get(
  '/employees',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (_req, res) => {
    const employees = await prisma.user.findMany({
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        department: true,
        jobTitle: true,
        monthlySalary: true,
        joiningDate: true,
        leavingDate: true,
        resignationRequestedDate: true,
        employmentStatus: true,
      },
    });
    const invitations = await prisma.invitation.findMany({ orderBy: { createdAt: 'desc' } });
    return res.json({ employees, invitations });
  })
);

router.post(
  '/invitations',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (req, res) => {
    const { email, access = 'user', monthlySalary = 0 } = req.body;
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      return res.status(400).json({ error: 'Valid email is required' });
    }

    const token = generateInviteToken();
    const invite = await prisma.invitation.create({
      data: {
        email: normalizedEmail,
        access: access === 'admin' ? 'admin' : access === 'hr' ? 'hr' : 'user',
        monthlySalary: Number(monthlySalary) || 0,
        token,
        invitedById: req.user.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    const link = `${ENV.APP_HOST}/invite?token=${token}&email=${encodeURIComponent(normalizedEmail)}&access=${invite.access}`;
    return res.status(201).json({ invitation: invite, link });
  })
);

router.post(
  '/invitations/bulk',
  roleMiddleware('hr', 'admin'),
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'Excel or CSV file is required' });
    }

    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

    const created = [];
    for (const row of rows) {
      const email = String(row.email || row.Email || '').trim().toLowerCase();
      if (!email || !email.includes('@')) continue;
      const accessRaw = String(row.access || row.Access || 'employee').trim().toLowerCase();
      const access = accessRaw === 'admin' ? 'admin' : accessRaw === 'hr' ? 'hr' : 'user';
      const token = generateInviteToken();
      const invite = await prisma.invitation.create({
        data: {
          email,
          access,
          token,
          invitedById: req.user.id,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      });
      created.push({
        invitation: invite,
        link: `${ENV.APP_HOST}/invite?token=${token}&email=${encodeURIComponent(email)}&access=${access}`,
      });
    }

    return res.status(201).json({ count: created.length, created });
  })
);

router.post(
  '/lifecycle/:userId/approve-exit',
  roleMiddleware('hr'),
  asyncHandler(async (req, res) => {
    const userId = Number(req.params.userId);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.resignationRequestedDate) {
      return res.status(404).json({ error: 'Pending resignation not found' });
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        leavingDate: user.resignationRequestedDate,
        resignationRequestedDate: null,
        employmentStatus: deriveEmploymentStatus({
          joiningDate: user.joiningDate,
          leavingDate: user.resignationRequestedDate,
        }),
      },
    });
    return res.json({ user: updated });
  })
);

router.get(
  '/payroll',
  roleMiddleware('hr'),
  asyncHandler(async (_req, res) => {
    const staff = await prisma.user.findMany({ orderBy: { id: 'asc' } });
    const rows = staff.map((u) => ({
      id: u.id,
      fullName: u.fullName,
      presentDays: u.presentDays,
      paidLeaves: u.paidLeaves,
      holidays: u.holidays,
      halfDays: u.halfDays,
      payableDays: calculatePayableDays(u),
      monthlySalary: u.monthlySalary,
      grossSalary: calculateGrossSalary(u.monthlySalary, u),
    }));
    return res.json({ rows });
  })
);

router.get(
  '/payments',
  roleMiddleware('hr'),
  asyncHandler(async (_req, res) => {
    const payments = await prisma.payment.findMany({
      include: { user: { select: { fullName: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return res.json({ payments });
  })
);

router.post(
  '/payments',
  roleMiddleware('hr'),
  asyncHandler(async (req, res) => {
    const { userId, type = 'Salary', amount, dueDate, status = 'Pending' } = req.body;
    const payment = await prisma.payment.create({
      data: {
        userId: Number(userId),
        type,
        amount: Number(amount),
        dueDate,
        status,
        paidAt: status === 'Paid' ? new Date() : null,
      },
      include: { user: { select: { fullName: true } } },
    });
    return res.status(201).json({ payment });
  })
);

router.patch(
  '/payments/:id/mark-paid',
  roleMiddleware('hr'),
  asyncHandler(async (req, res) => {
    const payment = await prisma.payment.update({
      where: { id: Number(req.params.id) },
      data: { status: 'Paid', paidAt: new Date() },
      include: { user: { select: { fullName: true } } },
    });
    return res.json({ payment });
  })
);

module.exports = router;
