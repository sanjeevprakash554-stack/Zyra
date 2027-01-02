const express = require('express');
const prisma = require('../../config/db');
const asyncHandler = require('../../utils/asyncHandler');
const authMiddleware = require('../../middleware/auth.middleware');
const roleMiddleware = require('../../middleware/role.middleware');
const {
  estimateLeaveDays,
  calculateWorkingLeaveDays,
  calculatePayableDays,
  calculateGrossSalary,
  calculateNetSalary,
  formatEmployeeCode,
} = require('../../utils/payroll');

const router = express.Router();
router.use(authMiddleware);

router.get(
  '/tasks',
  roleMiddleware('user', 'hr', 'admin'),
  asyncHandler(async (_req, res) => {
    const tasks = await prisma.task.findMany({
      include: { assignee: { select: { id: true, fullName: true } } },
      orderBy: { id: 'desc' },
    });
    return res.json({ tasks });
  })
);

router.post(
  '/tasks',
  roleMiddleware('user', 'admin'),
  asyncHandler(async (req, res) => {
    const { title, description = '', assigneeId, dueDate = 'Not set', status = 'ToDo', tag = 'General' } = req.body;
    const task = await prisma.task.create({
      data: {
        title,
        description,
        assigneeId: assigneeId ? Number(assigneeId) : req.user.id,
        dueDate,
        status,
        tag,
      },
      include: { assignee: { select: { id: true, fullName: true } } },
    });
    return res.status(201).json({ task });
  })
);

router.patch(
  '/tasks/:id/status',
  roleMiddleware('user', 'admin'),
  asyncHandler(async (req, res) => {
    const task = await prisma.task.update({
      where: { id: Number(req.params.id) },
      data: { status: req.body.status },
      include: { assignee: { select: { id: true, fullName: true } } },
    });
    return res.json({ task });
  })
);

router.get(
  '/leaves',
  asyncHandler(async (req, res) => {
    const where = req.user.role === 'user' ? { userId: req.user.id } : {};
    const leaves = await prisma.leaveRequest.findMany({
      where,
      include: { user: { select: { id: true, fullName: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return res.json({ leaves });
  })
);

router.get(
  '/leave-balances',
  asyncHandler(async (req, res) => {
    const where = req.user.role === 'user' ? { id: req.user.id } : {};
    const users = await prisma.user.findMany({
      where,
      select: {
        id: true,
        fullName: true,
        paidLeaveQuota: true,
        casualLeaveQuota: true,
        sickLeaveQuota: true,
        leaveRequests: {
          where: { status: 'Approved' },
          select: { leaveType: true, daysCount: true },
        },
      },
      orderBy: { id: 'asc' },
    });

    const balances = users.map((u) => {
      const used = { Paid: 0, Casual: 0, Sick: 0, Unpaid: 0 };
      for (const lr of u.leaveRequests) {
        const key = used[lr.leaveType] !== undefined ? lr.leaveType : 'Paid';
        used[key] += lr.daysCount || 1;
      }
      return {
        userId: u.id,
        fullName: u.fullName,
        paid: { quota: u.paidLeaveQuota, used: used.Paid, remaining: Math.max(0, u.paidLeaveQuota - used.Paid) },
        casual: { quota: u.casualLeaveQuota, used: used.Casual, remaining: Math.max(0, u.casualLeaveQuota - used.Casual) },
        sick: { quota: u.sickLeaveQuota, used: used.Sick, remaining: Math.max(0, u.sickLeaveQuota - used.Sick) },
        unpaidUsed: used.Unpaid,
      };
    });
    return res.json({ balances });
  })
);

router.post(
  '/leaves',
  asyncHandler(async (req, res) => {
    const { dates, startDate, endDate, leaveType = 'Paid', reason = '—' } = req.body;
    const targetUserId = req.user.id;

    let daysCount = 1;
    let formattedDates = dates || '';
    let parsedStart = null;
    let parsedEnd = null;

    if (startDate) {
      const holidays = await prisma.holiday.findMany({ select: { holidayDate: true } });
      const holidayIso = holidays.map((h) => new Date(h.holidayDate).toISOString().slice(0, 10));
      const effectiveEnd = endDate || startDate;
      parsedStart = new Date(`${startDate}T00:00:00.000Z`);
      parsedEnd = new Date(`${effectiveEnd}T00:00:00.000Z`);
      daysCount = calculateWorkingLeaveDays(parsedStart, parsedEnd, holidayIso);
      formattedDates =
        formattedDates ||
        (startDate === effectiveEnd ? startDate : `${startDate} – ${effectiveEnd}`);
    } else if (formattedDates) {
      daysCount = estimateLeaveDays(formattedDates);
    }

    const leave = await prisma.leaveRequest.create({
      data: {
        userId: targetUserId,
        leaveType: String(leaveType || 'Paid'),
        startDate: parsedStart,
        endDate: parsedEnd,
        daysCount,
        dates: formattedDates || new Date().toISOString().slice(0, 10),
        reason,
      },
      include: { user: { select: { id: true, fullName: true } } },
    });
    return res.status(201).json({ leave });
  })
);

router.patch(
  '/leaves/:id',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (req, res) => {
    const { status } = req.body;
    const leaveId = Number(req.params.id);
    if (!['Pending', 'Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ error: 'Invalid leave status' });
    }

    const existing = await prisma.leaveRequest.findUnique({
      where: { id: leaveId },
      include: { user: { select: { id: true, paidLeaves: true } } },
    });
    if (!existing) {
      return res.status(404).json({ error: 'Leave request not found' });
    }

    const leaveDays = Math.round(existing.daysCount || estimateLeaveDays(existing.dates));
    const isPaidBucket = existing.leaveType !== 'Unpaid';
    const becomingApproved = existing.status !== 'Approved' && status === 'Approved';
    const revokingApproved = existing.status === 'Approved' && status !== 'Approved';
    const reviewerRoleLabel = req.user.role === 'hr' ? 'HR' : 'Manager';
    const reviewerName = req.user.fullName || reviewerRoleLabel;
    const reviewedBy = status === 'Pending' ? null : `${reviewerName} (${reviewerRoleLabel})`;

    const leave = await prisma.$transaction(async (tx) => {
      const updatedLeave = await tx.leaveRequest.update({
        where: { id: leaveId },
        data: { status, reviewedBy },
        include: { user: { select: { id: true, fullName: true } } },
      });

      if (isPaidBucket && becomingApproved) {
        await tx.user.update({
          where: { id: existing.userId },
          data: { paidLeaves: { increment: leaveDays } },
        });
      } else if (isPaidBucket && revokingApproved) {
        const nextPaidLeaves = Math.max(0, (existing.user?.paidLeaves || 0) - leaveDays);
        await tx.user.update({
          where: { id: existing.userId },
          data: { paidLeaves: nextPaidLeaves },
        });
      }

      return updatedLeave;
    });

    return res.json({ leave, syncedLeaveDays: becomingApproved ? leaveDays : revokingApproved ? -leaveDays : 0 });
  })
);

router.get(
  '/holidays',
  asyncHandler(async (_req, res) => {
    const holidays = await prisma.holiday.findMany({ orderBy: { holidayDate: 'asc' } });
    return res.json({ holidays });
  })
);

router.get(
  '/calendar',
  asyncHandler(async (_req, res) => {
    const events = await prisma.calendarEvent.findMany({ orderBy: { dayOfMonth: 'asc' } });
    return res.json({ events });
  })
);

router.post(
  '/calendar',
  asyncHandler(async (req, res) => {
    const { title, dayOfMonth, month = 12, year = 2026, category = 'blue' } = req.body;
    if (!title?.trim() || !dayOfMonth) {
      return res.status(400).json({ error: 'Event title and day are required' });
    }
    const event = await prisma.calendarEvent.create({
      data: {
        title: title.trim(),
        dayOfMonth: Number(dayOfMonth),
        month: Number(month),
        year: Number(year),
        category,
      },
    });
    return res.status(201).json({ event });
  })
);

/* Employee Documents Vault */
router.get(
  '/documents',
  asyncHandler(async (req, res) => {
    const where =
      req.user.role === 'user'
        ? { userId: req.user.id }
        : req.query.userId
          ? { userId: Number(req.query.userId) }
          : {};
    const documents = await prisma.employeeDocument.findMany({
      where,
      include: { user: { select: { fullName: true, employeeCode: true } } },
      orderBy: { uploadedAt: 'desc' },
    });
    return res.json({ documents });
  })
);

router.post(
  '/documents',
  asyncHandler(async (req, res) => {
    const { userId, title, docType = 'ID Proof', fileName = '', fileUrl = '' } = req.body;
    const targetUserId = req.user.role !== 'user' && userId ? Number(userId) : req.user.id;
    if (!title?.trim()) {
      return res.status(400).json({ error: 'Document title is required' });
    }
    const document = await prisma.employeeDocument.create({
      data: {
        userId: targetUserId,
        title: title.trim(),
        docType: String(docType),
        fileName: String(fileName),
        fileUrl: String(fileUrl),
        verified: req.user.role === 'hr',
      },
      include: { user: { select: { fullName: true, employeeCode: true } } },
    });
    return res.status(201).json({ document });
  })
);

router.patch(
  '/documents/:id',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (req, res) => {
    const document = await prisma.employeeDocument.update({
      where: { id: Number(req.params.id) },
      data: { verified: Boolean(req.body.verified) },
    });
    return res.json({ document });
  })
);

router.delete(
  '/documents/:id',
  asyncHandler(async (req, res) => {
    const existing = await prisma.employeeDocument.findUnique({ where: { id: Number(req.params.id) } });
    if (!existing) return res.status(404).json({ error: 'Document not found' });
    if (req.user.role === 'user' && existing.userId !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await prisma.employeeDocument.delete({ where: { id: existing.id } });
    return res.json({ deleted: true });
  })
);

/* Onboarding Checklist & Policies */
router.get(
  '/onboarding',
  asyncHandler(async (req, res) => {
    const targetUserId =
      req.user.role !== 'user' && req.query.userId ? Number(req.query.userId) : req.user.id;
    const [tasks, user] = await Promise.all([
      prisma.onboardingTask.findMany({
        where: { userId: targetUserId },
        orderBy: { id: 'asc' },
      }),
      prisma.user.findUnique({
        where: { id: targetUserId },
        select: { id: true, employeeCode: true, policiesAcceptedAt: true, fullName: true },
      }),
    ]);
    return res.json({
      tasks,
      employeeCode: user?.employeeCode || formatEmployeeCode(targetUserId),
      policiesAcceptedAt: user?.policiesAcceptedAt || null,
    });
  })
);

router.patch(
  '/onboarding/:taskId',
  asyncHandler(async (req, res) => {
    const taskId = Number(req.params.taskId);
    const existing = await prisma.onboardingTask.findUnique({ where: { id: taskId } });
    if (!existing) return res.status(404).json({ error: 'Onboarding task not found' });
    if (req.user.role === 'user' && existing.userId !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const completed = Boolean(req.body.completed);
    const task = await prisma.onboardingTask.update({
      where: { id: taskId },
      data: { completed, completedAt: completed ? new Date() : null },
    });
    return res.json({ task });
  })
);

router.post(
  '/onboarding/accept-policies',
  asyncHandler(async (req, res) => {
    const now = new Date();
    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: { policiesAcceptedAt: now },
      select: { id: true, policiesAcceptedAt: true },
    });
    await prisma.onboardingTask.updateMany({
      where: { userId: req.user.id, category: 'Rules' },
      data: { completed: true, completedAt: now },
    });
    return res.json({ user });
  })
);

router.post(
  '/bank-details',
  asyncHandler(async (req, res) => {
    const { userId, bankName = '', bankAccountNumber = '', ifscCode = '', panNumber = '' } = req.body;
    const targetUserId = req.user.role !== 'user' && userId ? Number(userId) : req.user.id;
    const user = await prisma.user.update({
      where: { id: targetUserId },
      data: {
        bankName: String(bankName).trim(),
        bankAccountNumber: String(bankAccountNumber).trim(),
        ifscCode: String(ifscCode).trim().toUpperCase(),
        panNumber: String(panNumber).trim().toUpperCase(),
      },
      select: {
        id: true,
        bankName: true,
        bankAccountNumber: true,
        ifscCode: true,
        panNumber: true,
      },
    });
    await prisma.onboardingTask.updateMany({
      where: { userId: targetUserId, title: { contains: 'bank' } },
      data: { completed: true, completedAt: new Date() },
    });
    return res.json({ user });
  })
);

/* Payslips History */
router.get(
  '/payslips',
  asyncHandler(async (req, res) => {
    const where = req.user.role === 'hr' ? {} : { userId: req.user.id };
    const payslips = await prisma.payslip.findMany({
      where,
      include: { user: { select: { fullName: true, employeeCode: true, department: true, jobTitle: true } } },
      orderBy: [{ year: 'desc' }, { month: 'desc' }, { id: 'desc' }],
    });
    return res.json({ payslips });
  })
);

/* Helpdesk */
router.get(
  '/helpdesk',
  asyncHandler(async (req, res) => {
    const where = req.user.role === 'user' ? { userId: req.user.id } : {};
    const tickets = await prisma.helpdeskTicket.findMany({
      where,
      include: { user: { select: { fullName: true, employeeCode: true, department: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return res.json({ tickets });
  })
);

router.post(
  '/helpdesk',
  asyncHandler(async (req, res) => {
    const { category = 'Question', letterType = '', subject, description = '', priority = 'Medium' } = req.body;
    if (!subject?.trim()) {
      return res.status(400).json({ error: 'Ticket subject is required' });
    }
    const ticket = await prisma.helpdeskTicket.create({
      data: {
        userId: req.user.id,
        category: String(category),
        letterType: String(letterType),
        subject: subject.trim(),
        description: String(description),
        priority: String(priority),
      },
      include: { user: { select: { fullName: true, employeeCode: true, department: true } } },
    });
    return res.status(201).json({ ticket });
  })
);

router.patch(
  '/helpdesk/:id',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (req, res) => {
    const { status, hrResponse } = req.body;
    const data = {};
    if (status !== undefined) data.status = String(status);
    if (hrResponse !== undefined) data.hrResponse = String(hrResponse);
    const ticket = await prisma.helpdeskTicket.update({
      where: { id: Number(req.params.id) },
      data,
      include: { user: { select: { fullName: true, employeeCode: true, department: true } } },
    });
    return res.json({ ticket });
  })
);

/* Performance (Goals, Reviews, Compensation) */
router.get(
  '/performance',
  asyncHandler(async (req, res) => {
    const where = req.user.role === 'user' ? { userId: req.user.id } : {};
    const [goals, reviews, compensationChanges] = await Promise.all([
      prisma.goal.findMany({
        where,
        include: { user: { select: { fullName: true, employeeCode: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.performanceReview.findMany({
        where,
        include: { user: { select: { fullName: true, employeeCode: true, jobTitle: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.compensationChange.findMany({
        where,
        include: { user: { select: { fullName: true, employeeCode: true } } },
        orderBy: { effectiveDate: 'desc' },
      }),
    ]);
    return res.json({ goals, reviews, compensationChanges });
  })
);

router.post(
  '/performance/goals',
  roleMiddleware('user', 'admin'),
  asyncHandler(async (req, res) => {
    const { userId, title, description = '', targetDate = '' } = req.body;
    if (!title?.trim()) return res.status(400).json({ error: 'Goal title is required' });
    const targetUserId = req.user.role === 'admin' && userId ? Number(userId) : req.user.id;
    const goal = await prisma.goal.create({
      data: {
        userId: targetUserId,
        title: title.trim(),
        description: String(description),
        targetDate: String(targetDate),
      },
      include: { user: { select: { fullName: true, employeeCode: true } } },
    });
    return res.status(201).json({ goal });
  })
);

router.patch(
  '/performance/goals/:id',
  roleMiddleware('user', 'admin'),
  asyncHandler(async (req, res) => {
    const goalId = Number(req.params.id);
    const existing = await prisma.goal.findUnique({ where: { id: goalId } });
    if (!existing) return res.status(404).json({ error: 'Goal not found' });
    if (req.user.role === 'user' && existing.userId !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const progress = req.body.progress !== undefined ? Math.min(100, Math.max(0, Number(req.body.progress))) : existing.progress;
    const status = req.body.status || (progress === 100 ? 'Completed' : 'In Progress');
    const goal = await prisma.goal.update({
      where: { id: goalId },
      data: { progress, status },
      include: { user: { select: { fullName: true, employeeCode: true } } },
    });
    return res.json({ goal });
  })
);

router.post(
  '/performance/reviews',
  asyncHandler(async (req, res) => {
    const {
      userId,
      cycle = 'Jul – Dec 2026',
      selfRating = 0,
      selfNotes = '',
      reviewerRating = 0,
      reviewerNotes = '',
    } = req.body;
    const isSelf = req.user.role === 'user' || !userId || Number(userId) === req.user.id;
    const targetUserId = isSelf ? req.user.id : Number(userId);

    const safeSelfRating = isSelf ? Number(selfRating) || 0 : 0;
    const safeSelfNotes = isSelf ? String(selfNotes || '') : '';
    const safeReviewerRating = !isSelf ? Number(reviewerRating) || 0 : 0;
    const safeReviewerNotes = !isSelf ? String(reviewerNotes || '') : '';

    const status =
      safeReviewerRating > 0
        ? 'Completed'
        : safeSelfRating > 0
          ? 'Self-Review Submitted'
          : 'Pending Self-Review';

    const review = await prisma.performanceReview.create({
      data: {
        userId: targetUserId,
        cycle: String(cycle),
        selfRating: safeSelfRating,
        selfNotes: safeSelfNotes,
        reviewerRating: safeReviewerRating,
        reviewerNotes: safeReviewerNotes,
        status,
      },
      include: { user: { select: { fullName: true, employeeCode: true, jobTitle: true } } },
    });
    return res.status(201).json({ review });
  })
);

router.patch(
  '/performance/reviews/:id',
  asyncHandler(async (req, res) => {
    const reviewId = Number(req.params.id);
    const existing = await prisma.performanceReview.findUnique({ where: { id: reviewId } });
    if (!existing) return res.status(404).json({ error: 'Review not found' });
    if (req.user.role === 'user' && existing.userId !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const data = {};
    if (req.body.selfRating !== undefined) data.selfRating = Number(req.body.selfRating) || 0;
    if (req.body.selfNotes !== undefined) data.selfNotes = String(req.body.selfNotes);
    if (req.user.role !== 'user') {
      if (req.body.reviewerRating !== undefined) data.reviewerRating = Number(req.body.reviewerRating) || 0;
      if (req.body.reviewerNotes !== undefined) data.reviewerNotes = String(req.body.reviewerNotes);
      if (req.body.status !== undefined) data.status = String(req.body.status);
    } else if (!data.status && req.body.selfRating) {
      data.status = 'Self-Review Submitted';
    }

    const review = await prisma.performanceReview.update({
      where: { id: reviewId },
      data,
      include: { user: { select: { fullName: true, employeeCode: true, jobTitle: true } } },
    });
    return res.json({ review });
  })
);

router.get(
  '/attendance-records',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (_req, res) => {
    const istTodayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const nowMs = Date.now();

    const users = await prisma.user.findMany({
      orderBy: { id: 'asc' },
      include: {
        attendanceLogs: {
          orderBy: { id: 'desc' },
          take: 90,
        },
      },
    });

    const records = users.map((u) => {
      let totalMs = 0;
      let todayMs = 0;
      let todayBreakMs = 0;
      let isWorkingNow = false;
      const byDay = new Map();

      const chronological = [...u.attendanceLogs].sort((a, b) => a.id - b.id);

      for (const log of chronological) {
        const workDateStr = new Date(log.workDate).toISOString().slice(0, 10);

        let sessionMs = 0;
        const startMs = log.checkInAt ? new Date(log.checkInAt).getTime() : 0;
        const endMs = log.checkInAt
          ? log.checkOutAt
            ? new Date(log.checkOutAt).getTime()
            : nowMs
          : 0;

        if (log.checkInAt) {
          if (!log.checkOutAt && workDateStr === istTodayStr) {
            isWorkingNow = true;
          }
          if (endMs > startMs) {
            sessionMs = endMs - startMs;
          }
        }

        totalMs += sessionMs;
        if (workDateStr === istTodayStr) {
          todayMs += sessionMs;
        }

        const existingDay = byDay.get(workDateStr);
        if (!existingDay) {
          byDay.set(workDateStr, {
            id: workDateStr,
            workDate: log.workDate,
            workDateStr,
            checkInAt: log.checkInAt,
            checkOutAt: log.checkOutAt,
            lastCheckOutMs: log.checkOutAt ? new Date(log.checkOutAt).getTime() : null,
            totalMs: sessionMs,
            breakMs: 0,
            status: log.checkOutAt ? log.status : 'Working',
          });
        } else {
          if (existingDay.lastCheckOutMs && startMs > existingDay.lastCheckOutMs) {
            const gapMs = startMs - existingDay.lastCheckOutMs;
            existingDay.breakMs += gapMs;
            if (workDateStr === istTodayStr) {
              todayBreakMs += gapMs;
            }
          }
          existingDay.totalMs += sessionMs;
          existingDay.checkOutAt = log.checkOutAt;
          existingDay.lastCheckOutMs = log.checkOutAt ? new Date(log.checkOutAt).getTime() : null;
          existingDay.status = log.checkOutAt ? log.status : 'Working';
        }
      }

      const logs = Array.from(byDay.values())
        .sort((a, b) => new Date(b.workDate) - new Date(a.workDate))
        .map((day) => ({
          id: day.id,
          workDate: day.workDate,
          workDateStr: day.workDateStr,
          checkInAt: day.checkInAt,
          checkOutAt: day.checkOutAt,
          durationMinutes: Math.floor(day.totalMs / 60000),
          breakMinutes: Math.floor(day.breakMs / 60000),
          status: day.status,
        }));

      const loggedDays = logs.length;
      const totalMinutes = Math.floor(totalMs / 60000);
      const todayMinutes = Math.floor(todayMs / 60000);
      const todayBreakMinutes = Math.floor(todayBreakMs / 60000);
      const avgDailyMinutes = loggedDays ? Math.round(totalMinutes / loggedDays) : 0;

      return {
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        department: u.department,
        presentDays: u.presentDays,
        paidLeaves: u.paidLeaves,
        holidays: u.holidays,
        halfDays: u.halfDays,
        joiningDate: u.joiningDate,
        todayMinutes,
        todayBreakMinutes,
        totalMinutes,
        avgDailyMinutes,
        loggedDays,
        isWorkingNow,
        logs,
      };
    });

    return res.json({ records });
  })
);

router.post(
  '/attendance-records/:targetUserId/view',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (req, res) => {
    const targetUserId = Number(req.params.targetUserId);
    const log = await prisma.attendanceViewLog.create({
      data: {
        viewerId: req.user.id,
        viewerRole: req.user.role === 'hr' ? 'HR' : 'Admin',
        targetUserId,
      },
    });
    return res.status(201).json({ log });
  })
);

router.get(
  '/reports',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (_req, res) => {
    const istTodayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const todayDate = new Date(`${istTodayStr}T00:00:00.000Z`);

    const [tasks, users, leaves, payments, todayLogs] = await Promise.all([
      prisma.task.findMany(),
      prisma.user.findMany(),
      prisma.leaveRequest.findMany(),
      prisma.payment.findMany(),
      prisma.attendanceLog.findMany({ where: { workDate: todayDate } }),
    ]);

    const completed = tasks.filter((t) => t.status === 'Completed').length;
    const total = tasks.length;

    const checkedInIds = new Set(todayLogs.map((l) => l.userId));
    const workingNowIds = new Set(todayLogs.filter((l) => !l.checkOutAt).map((l) => l.userId));

    const activeEmployees = users.filter((u) => u.employmentStatus === 'active').length;
    const onboardingCount = users.filter((u) => u.employmentStatus === 'onboarding').length;
    const noticeCount = users.filter((u) => u.employmentStatus === 'notice_period').length;
    const exitedCount = users.filter((u) => u.employmentStatus === 'exited').length;

    const totalGrossPayroll = Math.round(
      users.reduce((sum, u) => sum + calculateGrossSalary(u.monthlySalary, u), 0) * 100
    ) / 100;
    const totalNetPayroll = Math.round(
      users.reduce((sum, u) => sum + calculateNetSalary(u.monthlySalary, u), 0) * 100
    ) / 100;
    const totalPayableDays = users.reduce((sum, u) => sum + calculatePayableDays(u), 0);

    const paymentsPaidAmount = payments
      .filter((p) => p.status === 'Paid')
      .reduce((sum, p) => sum + (p.amount || 0), 0);
    const paymentsPendingAmount = payments
      .filter((p) => p.status === 'Pending')
      .reduce((sum, p) => sum + (p.amount || 0), 0);

    return res.json({
      tasksTotal: total,
      tasksCompleted: completed,
      tasksOpen: total - completed,
      completionPercent: total ? Math.round((completed / total) * 100) : 0,
      employeesTotal: users.length,
      presentTotal: activeEmployees,
      activeEmployees,
      onboardingCount,
      noticeCount,
      exitedCount,
      checkedInTodayCount: checkedInIds.size,
      workingNowCount: workingNowIds.size,
      leavesTotal: leaves.length,
      leavesPending: leaves.filter((l) => l.status === 'Pending').length,
      leavesApproved: leaves.filter((l) => l.status === 'Approved').length,
      leavesRejected: leaves.filter((l) => l.status === 'Rejected').length,
      totalGrossPayroll,
      totalNetPayroll,
      avgPayableDays: users.length ? Math.round((totalPayableDays / users.length) * 10) / 10 : 0,
      paymentsPaidAmount,
      paymentsPendingAmount,
    });
  })
);

module.exports = router;
