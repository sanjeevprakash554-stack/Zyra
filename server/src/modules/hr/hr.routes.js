const express = require('express');
const multer = require('multer');
const XLSX = require('xlsx');
const prisma = require('../../config/db');
const ENV = require('../../config/env');
const asyncHandler = require('../../utils/asyncHandler');
const authMiddleware = require('../../middleware/auth.middleware');
const roleMiddleware = require('../../middleware/role.middleware');
const { generateInviteToken } = require('../../utils/token');
const {
  calculatePayableDays,
  calculateGrossSalary,
  calculateTotalDeductions,
  calculateNetSalary,
  calculateFnfSettlement,
  deriveEmploymentStatus,
  formatEmployeeCode,
} = require('../../utils/payroll');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

router.use(authMiddleware);

const DEFAULT_ONBOARDING_TASKS = [
  { title: 'Upload government ID proof & resume', category: 'Documents' },
  { title: 'Submit bank account & PAN details', category: 'Documents' },
  { title: 'Generate official Employee ID', category: 'Identity' },
  { title: 'Read & acknowledge company rules and policies', category: 'Rules' },
];

router.get(
  '/employees',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (_req, res) => {
    const employees = await prisma.user.findMany({
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        employeeCode: true,
        fullName: true,
        email: true,
        role: true,
        department: true,
        jobTitle: true,
        phone: true,
        address: true,
        emergencyContact: true,
        bankName: true,
        bankAccountNumber: true,
        ifscCode: true,
        panNumber: true,
        monthlySalary: true,
        pfDeduction: true,
        taxDeduction: true,
        otherDeduction: true,
        joiningDate: true,
        leavingDate: true,
        resignationRequestedDate: true,
        exitReason: true,
        exitClearanceDone: true,
        fnfSettled: true,
        fnfAmount: true,
        policiesAcceptedAt: true,
        employmentStatus: true,
        presentDays: true,
        paidLeaves: true,
        holidays: true,
        halfDays: true,
        paidLeaveQuota: true,
        casualLeaveQuota: true,
        sickLeaveQuota: true,
        documents: { orderBy: { uploadedAt: 'desc' } },
        onboardingTasks: { orderBy: { id: 'asc' } },
      },
    });
    const invitations = await prisma.invitation.findMany({ orderBy: { createdAt: 'desc' } });
    return res.json({
      employees: employees.map((u) => ({
        ...u,
        employeeCode: u.employeeCode || formatEmployeeCode(u.id),
      })),
      invitations,
    });
  })
);

router.patch(
  '/employees/:id',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (req, res) => {
    const userId = Number(req.params.id);
    const {
      fullName,
      employeeCode,
      department,
      jobTitle,
      phone,
      address,
      emergencyContact,
      bankName,
      bankAccountNumber,
      ifscCode,
      panNumber,
      monthlySalary,
      employmentStatus,
      joiningDate,
      paidLeaveQuota,
      casualLeaveQuota,
      sickLeaveQuota,
    } = req.body;

    const data = {};
    if (fullName !== undefined) data.fullName = String(fullName).trim();
    if (employeeCode !== undefined) data.employeeCode = String(employeeCode).trim() || null;
    if (department !== undefined) data.department = String(department).trim();
    if (jobTitle !== undefined) data.jobTitle = String(jobTitle).trim();
    if (phone !== undefined) data.phone = String(phone).trim();
    if (address !== undefined) data.address = String(address).trim();
    if (emergencyContact !== undefined) data.emergencyContact = String(emergencyContact).trim();
    if (bankName !== undefined) data.bankName = String(bankName).trim();
    if (bankAccountNumber !== undefined) data.bankAccountNumber = String(bankAccountNumber).trim();
    if (ifscCode !== undefined) data.ifscCode = String(ifscCode).trim().toUpperCase();
    if (panNumber !== undefined) data.panNumber = String(panNumber).trim().toUpperCase();
    if (monthlySalary !== undefined) data.monthlySalary = Number(monthlySalary) || 0;
    if (employmentStatus !== undefined) data.employmentStatus = employmentStatus;
    if (joiningDate) data.joiningDate = new Date(joiningDate);
    if (paidLeaveQuota !== undefined) data.paidLeaveQuota = Number(paidLeaveQuota) || 0;
    if (casualLeaveQuota !== undefined) data.casualLeaveQuota = Number(casualLeaveQuota) || 0;
    if (sickLeaveQuota !== undefined) data.sickLeaveQuota = Number(sickLeaveQuota) || 0;

    const updated = await prisma.user.update({
      where: { id: userId },
      data,
    });
    return res.json({ employee: updated });
  })
);

router.post(
  '/invitations',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (req, res) => {
    const { email, access = 'user', monthlySalary = 0, jobTitle = '', department = '' } = req.body;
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
        jobTitle: jobTitle ? String(jobTitle).trim() : null,
        department: department ? String(department).trim() : null,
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
  '/invitations/:id/onboard',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (req, res) => {
    const inviteId = Number(req.params.id);
    const invite = await prisma.invitation.findUnique({ where: { id: inviteId } });
    if (!invite) {
      return res.status(404).json({ error: 'Invitation not found' });
    }

    const bcrypt = require('bcryptjs');
    const passwordHash = await bcrypt.hash('demo123', 10);
    const fullName = invite.email.split('@')[0];

    let user = await prisma.user.upsert({
      where: { email: invite.email },
      update: {
        role: invite.access,
        employmentStatus: 'active',
        joiningDate: new Date(),
      },
      create: {
        fullName,
        email: invite.email,
        passwordHash,
        role: invite.access,
        monthlySalary: invite.monthlySalary || 0,
        department: invite.department || 'General',
        jobTitle: invite.jobTitle || (invite.access === 'hr' ? 'HR Executive' : 'Employee'),
        employmentStatus: 'active',
        joiningDate: new Date(),
      },
    });

    if (!user.employeeCode) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { employeeCode: formatEmployeeCode(user.id) },
      });
    }

    const existingTasks = await prisma.onboardingTask.count({ where: { userId: user.id } });
    if (!existingTasks) {
      await prisma.onboardingTask.createMany({
        data: DEFAULT_ONBOARDING_TASKS.map((t) => ({
          userId: user.id,
          title: t.title,
          category: t.category,
          completed: t.category === 'Identity',
          completedAt: t.category === 'Identity' ? new Date() : null,
        })),
      });
    }

    const updatedInvite = await prisma.invitation.update({
      where: { id: inviteId },
      data: {
        status: 'Completed',
        jobTitle: user.jobTitle,
        department: user.department,
      },
    });

    return res.json({ user, invitation: updatedInvite });
  })
);

router.patch(
  '/lifecycle/:userId/clearance',
  roleMiddleware('hr'),
  asyncHandler(async (req, res) => {
    const userId = Number(req.params.userId);
    const { exitClearanceDone, exitReason } = req.body;
    const data = {};
    if (exitClearanceDone !== undefined) data.exitClearanceDone = Boolean(exitClearanceDone);
    if (exitReason !== undefined) data.exitReason = String(exitReason || '').trim() || null;

    const updated = await prisma.user.update({ where: { id: userId }, data });
    return res.json({ user: updated });
  })
);

router.post(
  '/lifecycle/:userId/fnf',
  roleMiddleware('hr'),
  asyncHandler(async (req, res) => {
    const userId = Number(req.params.userId);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    const fnf = calculateFnfSettlement(user);
    const finalAmount =
      req.body.amount !== undefined ? Number(req.body.amount) : fnf.netSettlement;

    const [updated, payment] = await prisma.$transaction([
      prisma.user.update({
        where: { id: userId },
        data: {
          fnfSettled: true,
          fnfAmount: finalAmount,
          exitClearanceDone: true,
        },
      }),
      prisma.payment.create({
        data: {
          userId,
          type: 'Salary',
          amount: finalAmount,
          dueDate: new Date().toISOString().slice(0, 10),
          status: req.body.markPaid ? 'Paid' : 'Pending',
          paidAt: req.body.markPaid ? new Date() : null,
        },
      }),
    ]);

    return res.json({ user: updated, payment, fnf: { ...fnf, netSettlement: finalAmount } });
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
    const rows = staff.map((u) => {
      const grossSalary = calculateGrossSalary(u.monthlySalary, u);
      const totalDeductions = calculateTotalDeductions(u);
      return {
        id: u.id,
        employeeCode: u.employeeCode || formatEmployeeCode(u.id),
        fullName: u.fullName,
        presentDays: u.presentDays,
        paidLeaves: u.paidLeaves,
        holidays: u.holidays,
        halfDays: u.halfDays,
        payableDays: calculatePayableDays(u),
        monthlySalary: u.monthlySalary,
        grossSalary,
        pfDeduction: u.pfDeduction,
        taxDeduction: u.taxDeduction,
        otherDeduction: u.otherDeduction,
        totalDeductions,
        netSalary: calculateNetSalary(u.monthlySalary, u),
      };
    });
    return res.json({ rows });
  })
);

router.patch(
  '/payroll/:userId',
  roleMiddleware('hr'),
  asyncHandler(async (req, res) => {
    const userId = Number(req.params.userId);
    const {
      monthlySalary,
      presentDays,
      paidLeaves,
      holidays,
      halfDays,
      pfDeduction,
      taxDeduction,
      otherDeduction,
    } = req.body;
    const data = {};
    if (monthlySalary !== undefined) data.monthlySalary = Number(monthlySalary);
    if (presentDays !== undefined) data.presentDays = Number(presentDays);
    if (paidLeaves !== undefined) data.paidLeaves = Number(paidLeaves);
    if (holidays !== undefined) data.holidays = Number(holidays);
    if (halfDays !== undefined) data.halfDays = Number(halfDays);
    if (pfDeduction !== undefined) data.pfDeduction = Number(pfDeduction);
    if (taxDeduction !== undefined) data.taxDeduction = Number(taxDeduction);
    if (otherDeduction !== undefined) data.otherDeduction = Number(otherDeduction);

    const updated = await prisma.user.update({
      where: { id: userId },
      data,
    });

    return res.json({
      row: {
        id: updated.id,
        employeeCode: updated.employeeCode || formatEmployeeCode(updated.id),
        fullName: updated.fullName,
        presentDays: updated.presentDays,
        paidLeaves: updated.paidLeaves,
        holidays: updated.holidays,
        halfDays: updated.halfDays,
        payableDays: calculatePayableDays(updated),
        monthlySalary: updated.monthlySalary,
        grossSalary: calculateGrossSalary(updated.monthlySalary, updated),
        pfDeduction: updated.pfDeduction,
        taxDeduction: updated.taxDeduction,
        otherDeduction: updated.otherDeduction,
        totalDeductions: calculateTotalDeductions(updated),
        netSalary: calculateNetSalary(updated.monthlySalary, updated),
      },
    });
  })
);

router.post(
  '/payroll/generate-payslips',
  roleMiddleware('hr'),
  asyncHandler(async (req, res) => {
    const now = new Date();
    const month = Number(req.body.month) || now.getUTCMonth() + 1;
    const year = Number(req.body.year) || now.getUTCFullYear();
    const monthLabel =
      req.body.monthLabel ||
      new Date(Date.UTC(year, month - 1, 1)).toLocaleString('en-US', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      });

    const staff = await prisma.user.findMany({
      where: { employmentStatus: { not: 'exited' } },
      orderBy: { id: 'asc' },
    });

    const generated = [];
    for (const u of staff) {
      const payableDays = calculatePayableDays(u);
      const grossSalary = calculateGrossSalary(u.monthlySalary, u);
      const totalDeductions = calculateTotalDeductions(u);
      const netSalary = calculateNetSalary(u.monthlySalary, u);

      const slip = await prisma.payslip.upsert({
        where: { userId_month_year: { userId: u.id, month, year } },
        update: {
          monthLabel,
          presentDays: u.presentDays,
          paidLeaves: u.paidLeaves,
          holidays: u.holidays,
          halfDays: u.halfDays,
          payableDays,
          monthlySalary: u.monthlySalary,
          grossSalary,
          pfDeduction: u.pfDeduction,
          taxDeduction: u.taxDeduction,
          otherDeduction: u.otherDeduction,
          totalDeductions,
          netSalary,
          status: 'Published',
          generatedAt: new Date(),
        },
        create: {
          userId: u.id,
          month,
          year,
          monthLabel,
          presentDays: u.presentDays,
          paidLeaves: u.paidLeaves,
          holidays: u.holidays,
          halfDays: u.halfDays,
          payableDays,
          monthlySalary: u.monthlySalary,
          grossSalary,
          pfDeduction: u.pfDeduction,
          taxDeduction: u.taxDeduction,
          otherDeduction: u.otherDeduction,
          totalDeductions,
          netSalary,
          status: 'Published',
        },
        include: {
          user: { select: { fullName: true, employeeCode: true, department: true, jobTitle: true } },
        },
      });
      generated.push(slip);
    }

    return res.status(201).json({ count: generated.length, payslips: generated });
  })
);

router.post(
  '/holidays',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (req, res) => {
    const { name, holidayDate, type = 'Public' } = req.body;
    if (!name?.trim() || !holidayDate) {
      return res.status(400).json({ error: 'Holiday name and date are required' });
    }
    const holiday = await prisma.holiday.create({
      data: {
        name: name.trim(),
        holidayDate: new Date(`${holidayDate}T00:00:00.000Z`),
        type: String(type || 'Public'),
      },
    });
    return res.status(201).json({ holiday });
  })
);

router.delete(
  '/holidays/:id',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (req, res) => {
    await prisma.holiday.delete({ where: { id: Number(req.params.id) } });
    return res.json({ deleted: true });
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

router.patch(
  '/attendance-sessions/:userId',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (req, res) => {
    const userId = Number(req.params.userId);
    const { workDate, checkInTime, checkOutTime, status = 'Present' } = req.body;

    if (!workDate || !/^\d{4}-\d{2}-\d{2}$/.test(workDate)) {
      return res.status(400).json({ error: 'Valid workDate (YYYY-MM-DD) is required' });
    }

    const targetDate = new Date(`${workDate}T00:00:00.000Z`);
    const existingLogs = await prisma.attendanceLog.findMany({
      where: { userId, workDate: targetDate },
      orderBy: { id: 'asc' },
    });

    if (status === 'Not Checked In' || !checkInTime) {
      if (existingLogs.length) {
        const user = await prisma.user.findUnique({ where: { id: userId }, select: { presentDays: true } });
        await prisma.$transaction([
          prisma.attendanceLog.deleteMany({ where: { userId, workDate: targetDate } }),
          prisma.user.update({
            where: { id: userId },
            data: { presentDays: Math.max(0, (user?.presentDays || 0) - 1) },
          }),
        ]);
      }
      return res.json({ cleared: true });
    }

    const parseTime = (hhmm) => {
      if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return null;
      return new Date(`${workDate}T${hhmm}:00+05:30`);
    };

    const checkInAt = parseTime(checkInTime);
    const checkOutAt = parseTime(checkOutTime);
    if (!checkInAt) {
      return res.status(400).json({ error: 'Valid checkInTime (HH:MM) is required' });
    }
    if (checkOutAt && checkOutAt < checkInAt) {
      return res.status(400).json({ error: 'Check-out time must be after check-in time' });
    }

    if (!existingLogs.length) {
      const [created] = await prisma.$transaction([
        prisma.attendanceLog.create({
          data: { userId, workDate: targetDate, checkInAt, checkOutAt, status },
        }),
        prisma.user.update({
          where: { id: userId },
          data: { presentDays: { increment: 1 } },
        }),
      ]);
      return res.json({ session: created });
    }

    const firstId = existingLogs[0].id;
    const lastId = existingLogs[existingLogs.length - 1].id;
    const ops = [
      prisma.attendanceLog.update({
        where: { id: firstId },
        data: { checkInAt, ...(firstId === lastId ? { checkOutAt } : {}), status },
      }),
    ];
    if (firstId !== lastId) {
      ops.push(
        prisma.attendanceLog.update({
          where: { id: lastId },
          data: { checkOutAt, status },
        })
      );
    }
    const results = await prisma.$transaction(ops);
    return res.json({ session: results[0] });
  })
);

/* Recruitment Routes */
router.get(
  '/recruitment',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (_req, res) => {
    const [openings, candidates, interviews, offers] = await Promise.all([
      prisma.jobOpening.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.candidate.findMany({
        include: { opening: { select: { title: true, department: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.interview.findMany({
        include: { candidate: { select: { fullName: true, email: true } } },
        orderBy: { scheduledAt: 'asc' },
      }),
      prisma.offerLetter.findMany({
        include: { candidate: { select: { fullName: true, email: true } } },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    return res.json({ openings, candidates, interviews, offers });
  })
);

router.post(
  '/recruitment/openings',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (req, res) => {
    const { title, department = 'Engineering', location = 'Hybrid', openings = 1, salaryBand = '' } = req.body;
    if (!title?.trim()) return res.status(400).json({ error: 'Job title is required' });
    const opening = await prisma.jobOpening.create({
      data: {
        title: title.trim(),
        department: String(department),
        location: String(location),
        openings: Number(openings) || 1,
        salaryBand: String(salaryBand),
      },
    });
    return res.status(201).json({ opening });
  })
);

router.patch(
  '/recruitment/openings/:id',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (req, res) => {
    const opening = await prisma.jobOpening.update({
      where: { id: Number(req.params.id) },
      data: { status: req.body.status },
    });
    return res.json({ opening });
  })
);

router.post(
  '/recruitment/candidates',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (req, res) => {
    const { openingId, fullName, email, phone = '', notes = '' } = req.body;
    if (!openingId || !fullName?.trim() || !email?.trim()) {
      return res.status(400).json({ error: 'Opening, name, and email are required' });
    }
    const candidate = await prisma.candidate.create({
      data: {
        openingId: Number(openingId),
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: String(phone),
        notes: String(notes),
      },
      include: { opening: { select: { title: true, department: true } } },
    });
    return res.status(201).json({ candidate });
  })
);

router.patch(
  '/recruitment/candidates/:id',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (req, res) => {
    const candidate = await prisma.candidate.update({
      where: { id: Number(req.params.id) },
      data: {
        ...(req.body.stage !== undefined ? { stage: req.body.stage } : {}),
        ...(req.body.notes !== undefined ? { notes: req.body.notes } : {}),
      },
      include: { opening: { select: { title: true, department: true } } },
    });
    return res.json({ candidate });
  })
);

router.post(
  '/recruitment/interviews',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (req, res) => {
    const { candidateId, round = 'Technical Round', scheduledAt, interviewer = 'HR / Lead' } = req.body;
    if (!candidateId || !scheduledAt) {
      return res.status(400).json({ error: 'Candidate and schedule time are required' });
    }
    const interview = await prisma.interview.create({
      data: {
        candidateId: Number(candidateId),
        round: String(round),
        scheduledAt: new Date(scheduledAt),
        interviewer: String(interviewer),
      },
      include: { candidate: { select: { fullName: true, email: true } } },
    });
    await prisma.candidate.update({
      where: { id: Number(candidateId) },
      data: { stage: 'Interview' },
    });
    return res.status(201).json({ interview });
  })
);

router.patch(
  '/recruitment/interviews/:id',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (req, res) => {
    const interview = await prisma.interview.update({
      where: { id: Number(req.params.id) },
      data: {
        ...(req.body.status !== undefined ? { status: req.body.status } : {}),
        ...(req.body.feedback !== undefined ? { feedback: req.body.feedback } : {}),
      },
      include: { candidate: { select: { fullName: true, email: true } } },
    });
    return res.json({ interview });
  })
);

router.post(
  '/recruitment/offers',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (req, res) => {
    const { candidateId, jobTitle, department = 'Engineering', monthlySalary = 0, joiningDate } = req.body;
    if (!candidateId || !jobTitle?.trim() || !joiningDate) {
      return res.status(400).json({ error: 'Candidate, job title, and joining date are required' });
    }
    const offer = await prisma.offerLetter.create({
      data: {
        candidateId: Number(candidateId),
        jobTitle: jobTitle.trim(),
        department: String(department),
        monthlySalary: Number(monthlySalary) || 0,
        joiningDate: new Date(`${joiningDate}T00:00:00.000Z`),
      },
      include: { candidate: { select: { fullName: true, email: true } } },
    });
    await prisma.candidate.update({
      where: { id: Number(candidateId) },
      data: { stage: 'Offered' },
    });
    return res.status(201).json({ offer });
  })
);

/* Performance HR Routes */
router.post(
  '/performance/compensation',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (req, res) => {
    const { userId, changeType = 'Increment', newTitle, newSalary, effectiveDate, reason = '' } = req.body;
    const targetUser = await prisma.user.findUnique({ where: { id: Number(userId) } });
    if (!targetUser) return res.status(404).json({ error: 'Employee not found' });

    const nextTitle = newTitle?.trim() || targetUser.jobTitle;
    const nextSalary = newSalary !== undefined ? Number(newSalary) : targetUser.monthlySalary;

    const [change] = await prisma.$transaction([
      prisma.compensationChange.create({
        data: {
          userId: targetUser.id,
          changeType,
          oldTitle: targetUser.jobTitle,
          newTitle: nextTitle,
          oldSalary: targetUser.monthlySalary,
          newSalary: nextSalary,
          effectiveDate: new Date(`${effectiveDate || new Date().toISOString().slice(0, 10)}T00:00:00.000Z`),
          reason: String(reason),
        },
        include: { user: { select: { fullName: true, employeeCode: true } } },
      }),
      prisma.user.update({
        where: { id: targetUser.id },
        data: {
          jobTitle: nextTitle,
          monthlySalary: nextSalary,
        },
      }),
    ]);

    return res.status(201).json({ change });
  })
);

module.exports = router;
