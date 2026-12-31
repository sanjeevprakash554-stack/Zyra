const express = require('express');
const prisma = require('../../config/db');
const asyncHandler = require('../../utils/asyncHandler');
const authMiddleware = require('../../middleware/auth.middleware');
const roleMiddleware = require('../../middleware/role.middleware');
const { calculatePayableDays, calculateGrossSalary } = require('../../utils/payroll');

const router = express.Router();
router.use(authMiddleware);

function getBusinessDateUTC() {
  const istDateStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  return new Date(`${istDateStr}T00:00:00.000Z`);
}

router.get(
  '/attendance/today',
  asyncHandler(async (req, res) => {
    const today = getBusinessDateUTC();
    const log = await prisma.attendanceLog.findUnique({
      where: { userId_workDate: { userId: req.user.id, workDate: today } },
    });
    const history = await prisma.attendanceLog.findMany({
      where: { userId: req.user.id },
      orderBy: { workDate: 'desc' },
      take: 15,
    });
    return res.json({ today: log, history });
  })
);

router.post(
  '/attendance/toggle',
  asyncHandler(async (req, res) => {
    const today = getBusinessDateUTC();
    const now = new Date();

    const existing = await prisma.attendanceLog.findUnique({
      where: { userId_workDate: { userId: req.user.id, workDate: today } },
    });

    if (!existing || !existing.checkInAt) {
      const log = await prisma.attendanceLog.upsert({
        where: { userId_workDate: { userId: req.user.id, workDate: today } },
        update: { checkInAt: now, status: 'Present' },
        create: { userId: req.user.id, workDate: today, checkInAt: now, status: 'Present' },
      });
      return res.json({ checkedIn: true, log });
    }

    if (!existing.checkOutAt) {
      const log = await prisma.attendanceLog.update({
        where: { id: existing.id },
        data: { checkOutAt: now },
      });
      return res.json({ checkedIn: false, log });
    }

    return res.status(400).json({ error: 'Already checked out for today' });
  })
);

router.get(
  '/payslip',
  roleMiddleware('user'),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    const payableDays = calculatePayableDays(user);
    const grossSalary = calculateGrossSalary(user.monthlySalary, user);
    return res.json({
      employee: user.fullName,
      payableDays,
      monthlySalary: user.monthlySalary,
      grossSalary,
      resignationRequestedDate: user.resignationRequestedDate,
    });
  })
);

router.post(
  '/resign',
  roleMiddleware('user'),
  asyncHandler(async (req, res) => {
    const { lastWorkingDay } = req.body;
    if (!lastWorkingDay) {
      return res.status(400).json({ error: 'Last working day is required' });
    }
    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: { resignationRequestedDate: new Date(lastWorkingDay) },
    });
    return res.json({ message: 'Resignation sent to HR', resignationRequestedDate: updated.resignationRequestedDate });
  })
);

module.exports = router;
