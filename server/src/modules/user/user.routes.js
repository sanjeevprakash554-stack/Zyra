const express = require('express');
const prisma = require('../../config/db');
const asyncHandler = require('../../utils/asyncHandler');
const authMiddleware = require('../../middleware/auth.middleware');
const roleMiddleware = require('../../middleware/role.middleware');
const {
  calculatePayableDays,
  calculateGrossSalary,
  calculateTotalDeductions,
  calculateNetSalary,
  calculateFnfSettlement,
  formatEmployeeCode,
} = require('../../utils/payroll');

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
    const todayLogs = await prisma.attendanceLog.findMany({
      where: { userId: req.user.id, workDate: today },
      orderBy: { id: 'asc' },
    });
    const log = todayLogs.length ? todayLogs[todayLogs.length - 1] : null;
    const allLogs = await prisma.attendanceLog.findMany({
      where: { userId: req.user.id },
      orderBy: { id: 'asc' },
      take: 120,
    });

    const nowMs = Date.now();
    const byDay = new Map();
    for (const entry of allLogs) {
      const dayKey = new Date(entry.workDate).toISOString().slice(0, 10);
      let sessionMs = 0;
      if (entry.checkInAt) {
        const startMs = new Date(entry.checkInAt).getTime();
        const endMs = entry.checkOutAt ? new Date(entry.checkOutAt).getTime() : nowMs;
        if (endMs > startMs) sessionMs = endMs - startMs;
      }

      const existing = byDay.get(dayKey);
      if (!existing) {
        byDay.set(dayKey, {
          id: dayKey,
          workDate: entry.workDate,
          checkInAt: entry.checkInAt,
          checkOutAt: entry.checkOutAt,
          totalMs: sessionMs,
          status: entry.checkOutAt ? entry.status : 'Working',
        });
      } else {
        existing.totalMs += sessionMs;
        existing.checkOutAt = entry.checkOutAt;
        existing.status = entry.checkOutAt ? entry.status : 'Working';
      }
    }

    const history = Array.from(byDay.values())
      .sort((a, b) => new Date(b.workDate) - new Date(a.workDate))
      .slice(0, 15)
      .map((d) => ({
        id: d.id,
        workDate: d.workDate,
        checkInAt: d.checkInAt,
        checkOutAt: d.checkOutAt,
        durationMinutes: Math.floor(d.totalMs / 60000),
        status: d.status,
      }));
    return res.json({ today: log, todayLogs, history });
  })
);

router.post(
  '/attendance/toggle',
  asyncHandler(async (req, res) => {
    const today = getBusinessDateUTC();
    const now = new Date();

    const openLog = await prisma.attendanceLog.findFirst({
      where: { userId: req.user.id, workDate: today, checkOutAt: null },
      orderBy: { id: 'desc' },
    });

    if (!openLog) {
      const existingDayLog = await prisma.attendanceLog.findFirst({
        where: { userId: req.user.id, workDate: today },
        select: { id: true },
      });

      const [log] = await prisma.$transaction([
        prisma.attendanceLog.create({
          data: { userId: req.user.id, workDate: today, checkInAt: now, status: 'Present' },
        }),
        ...(existingDayLog
          ? []
          : [
              prisma.user.update({
                where: { id: req.user.id },
                data: { presentDays: { increment: 1 } },
              }),
            ]),
      ]);
      return res.json({ checkedIn: true, log, syncedPresentDay: !existingDayLog });
    }

    const log = await prisma.attendanceLog.update({
      where: { id: openLog.id },
      data: { checkOutAt: now },
    });
    return res.json({ checkedIn: false, log });
  })
);

router.get(
  '/payslip',
  roleMiddleware('user', 'hr', 'admin'),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: {
        payslips: { orderBy: [{ year: 'desc' }, { month: 'desc' }] },
      },
    });
    const payableDays = calculatePayableDays(user);
    const grossSalary = calculateGrossSalary(user.monthlySalary, user);
    const totalDeductions = calculateTotalDeductions(user);
    const netSalary = calculateNetSalary(user.monthlySalary, user);
    const fnf = calculateFnfSettlement(user);

    return res.json({
      id: user.id,
      employeeCode: user.employeeCode || formatEmployeeCode(user.id),
      employee: user.fullName,
      department: user.department,
      jobTitle: user.jobTitle,
      joiningDate: user.joiningDate,
      leavingDate: user.leavingDate,
      employmentStatus: user.employmentStatus,
      presentDays: user.presentDays,
      paidLeaves: user.paidLeaves,
      holidays: user.holidays,
      halfDays: user.halfDays,
      payableDays,
      monthlySalary: user.monthlySalary,
      grossSalary,
      pfDeduction: user.pfDeduction,
      taxDeduction: user.taxDeduction,
      otherDeduction: user.otherDeduction,
      totalDeductions,
      netSalary,
      resignationRequestedDate: user.resignationRequestedDate,
      exitReason: user.exitReason,
      exitClearanceDone: user.exitClearanceDone,
      fnfSettled: user.fnfSettled,
      fnfAmount: user.fnfAmount ?? fnf.netSettlement,
      payslips: user.payslips,
    });
  })
);

router.post(
  '/resign',
  roleMiddleware('user', 'hr'),
  asyncHandler(async (req, res) => {
    const { lastWorkingDay, reason = '' } = req.body;
    if (!lastWorkingDay) {
      return res.status(400).json({ error: 'Last working day is required' });
    }
    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        resignationRequestedDate: new Date(lastWorkingDay),
        exitReason: String(reason || '').trim() || null,
      },
    });
    return res.json({
      message: 'Resignation sent to HR',
      resignationRequestedDate: updated.resignationRequestedDate,
      exitReason: updated.exitReason,
    });
  })
);

module.exports = router;
