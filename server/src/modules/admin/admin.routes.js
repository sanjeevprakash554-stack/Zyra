const express = require('express');
const prisma = require('../../config/db');
const asyncHandler = require('../../utils/asyncHandler');
const authMiddleware = require('../../middleware/auth.middleware');
const roleMiddleware = require('../../middleware/role.middleware');

const router = express.Router();
router.use(authMiddleware, roleMiddleware('admin'));

router.get(
  '/projects',
  asyncHandler(async (_req, res) => {
    const projects = await prisma.project.findMany({
      include: { milestones: true, tasks: true },
      orderBy: { id: 'asc' },
    });
    return res.json({ projects });
  })
);

router.patch(
  '/milestones/:id',
  asyncHandler(async (req, res) => {
    const { status } = req.body;
    const milestone = await prisma.projectMilestone.update({
      where: { id: Number(req.params.id) },
      data: { status },
    });
    return res.json({ milestone });
  })
);

router.get(
  '/company-finance',
  asyncHandler(async (_req, res) => {
    const milestones = await prisma.projectMilestone.findMany();
    const sum = (predicate) => milestones.filter(predicate).reduce((acc, m) => acc + m.amount, 0);
    return res.json({
      contractValue: sum(() => true),
      received: sum((m) => m.status === 'Paid'),
      pending: sum((m) => m.status !== 'Paid'),
      overdue: sum((m) => m.status === 'Overdue'),
    });
  })
);

router.get(
  '/view-logs',
  asyncHandler(async (_req, res) => {
    const logs = await prisma.attendanceViewLog.findMany({
      include: {
        viewer: { select: { fullName: true } },
        targetUser: { select: { fullName: true } },
      },
      orderBy: { viewedAt: 'desc' },
    });
    return res.json({ logs });
  })
);

module.exports = router;
