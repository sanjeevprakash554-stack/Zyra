const express = require('express');
const prisma = require('../../config/db');
const asyncHandler = require('../../utils/asyncHandler');
const authMiddleware = require('../../middleware/auth.middleware');
const roleMiddleware = require('../../middleware/role.middleware');
const { calculatePayableDays } = require('../../utils/payroll');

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
      include: { user: { select: { fullName: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return res.json({ leaves });
  })
);

router.post(
  '/leaves',
  asyncHandler(async (req, res) => {
    const { dates, reason = '—', userId } = req.body;
    const targetUserId =
      req.user.role !== 'user' && userId ? Number(userId) : req.user.id;
    const leave = await prisma.leaveRequest.create({
      data: { userId: targetUserId, dates, reason },
      include: { user: { select: { fullName: true } } },
    });
    return res.status(201).json({ leave });
  })
);

router.patch(
  '/leaves/:id',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (req, res) => {
    const { status } = req.body;
    const leave = await prisma.leaveRequest.update({
      where: { id: Number(req.params.id) },
      data: { status, reviewedBy: req.user.fullName },
      include: { user: { select: { fullName: true } } },
    });
    return res.json({ leave });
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

router.get(
  '/attendance-records',
  roleMiddleware('hr', 'admin'),
  asyncHandler(async (_req, res) => {
    const users = await prisma.user.findMany({ orderBy: { id: 'asc' } });
    const records = users.map((u) => ({
      id: u.id,
      fullName: u.fullName,
      presentDays: u.presentDays,
      paidLeaves: u.paidLeaves,
      holidays: u.holidays,
      halfDays: u.halfDays,
      payableDays: calculatePayableDays(u),
      joiningDate: u.joiningDate,
    }));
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
    const [tasks, users] = await Promise.all([prisma.task.findMany(), prisma.user.findMany()]);
    const completed = tasks.filter((t) => t.status === 'Completed').length;
    const total = tasks.length;
    return res.json({
      tasksTotal: total,
      tasksCompleted: completed,
      tasksOpen: total - completed,
      completionPercent: total ? Math.round((completed / total) * 100) : 0,
      employeesTotal: users.length,
      presentTotal: users.filter((u) => u.employmentStatus === 'active').length,
    });
  })
);

module.exports = router;
