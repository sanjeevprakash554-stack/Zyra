const bcrypt = require('bcryptjs');
const ENV = require('../src/config/env');
const prisma = require('../src/config/db');
const seedData = require('../src/seed/seedData');
const { deriveEmploymentStatus, formatEmployeeCode } = require('../src/utils/payroll');
const { runPhase6Backfill } = require('./backfillPhase6');

async function main() {
  if (process.env.SEED_IF_EMPTY === 'true') {
    const existingUsers = await prisma.user.count();
    if (existingUsers > 0) {
      console.log(`Database already has ${existingUsers} user(s); skipping seed.`);
      return;
    }
  }

  console.log(`Seeding ${ENV.APP_NAME} HRMS database...`);

  await prisma.compensationChange.deleteMany();
  await prisma.performanceReview.deleteMany();
  await prisma.goal.deleteMany();
  await prisma.offerLetter.deleteMany();
  await prisma.interview.deleteMany();
  await prisma.candidate.deleteMany();
  await prisma.jobOpening.deleteMany();
  await prisma.helpdeskTicket.deleteMany();
  await prisma.payslip.deleteMany();
  await prisma.holiday.deleteMany();
  await prisma.onboardingTask.deleteMany();
  await prisma.employeeDocument.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.announcement.deleteMany();
  await prisma.projectDocument.deleteMany();
  await prisma.payrollRunItem.deleteMany();
  await prisma.payrollRun.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.systemSetting.deleteMany();
  await prisma.userSession.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.attendanceViewLog.deleteMany();
  await prisma.attendanceLog.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.leaveRequest.deleteMany();
  await prisma.task.deleteMany();
  await prisma.projectMilestone.deleteMany();
  await prisma.project.deleteMany();
  await prisma.invitation.deleteMany();
  await prisma.calendarEvent.deleteMany();
  await prisma.user.deleteMany();
  await prisma.rolePermission.deleteMany();
  await prisma.permission.deleteMany();
  await prisma.roleDefinition.deleteMany();
  await prisma.designation.deleteMany();
  await prisma.team.deleteMany();
  await prisma.department.deleteMany();

  const passwordHash = await bcrypt.hash(seedData.DEMO_PASSWORD, 10);
  const userMap = {};

  for (const u of seedData.users) {
    const created = await prisma.user.create({
      data: {
        fullName: u.fullName,
        email: u.email,
        passwordHash,
        role: u.role,
        department: u.department,
        jobTitle: u.jobTitle,
        phone: u.phone || '',
        address: u.address || '',
        emergencyContact: u.emergencyContact || '',
        monthlySalary: u.monthlySalary,
        pfDeduction: u.pfDeduction || 0,
        taxDeduction: u.taxDeduction || 0,
        otherDeduction: u.otherDeduction || 0,
        joiningDate: new Date(u.joiningDate),
        policiesAcceptedAt: new Date(u.joiningDate),
        employmentStatus: deriveEmploymentStatus({ joiningDate: u.joiningDate }),
        presentDays: u.presentDays,
        paidLeaves: u.paidLeaves,
        holidays: u.holidays,
        halfDays: u.halfDays,
      },
    });
    const withCode = await prisma.user.update({
      where: { id: created.id },
      data: { employeeCode: formatEmployeeCode(created.id) },
    });
    userMap[u.email] = withCode;
  }

  const projectMap = {};
  for (const p of seedData.projects) {
    const created = await prisma.project.create({
      data: {
        name: p.name,
        documentType: p.documentType,
        milestones: { create: p.milestones },
      },
    });
    projectMap[p.name] = created;
  }

  for (const t of seedData.tasks) {
    await prisma.task.create({
      data: {
        title: t.title,
        description: t.description,
        assigneeId: userMap[t.assigneeEmail]?.id || null,
        projectId: t.projectName ? projectMap[t.projectName]?.id : null,
        dueDate: t.dueDate,
        status: t.status,
        tag: t.tag,
      },
    });
  }

  for (const l of seedData.leaves) {
    const user = userMap[l.email];
    if (user) {
      await prisma.leaveRequest.create({
        data: { userId: user.id, dates: l.dates, reason: l.reason, status: l.status },
      });
    }
  }

  for (const p of seedData.payments) {
    const user = userMap[p.email];
    if (user) {
      await prisma.payment.create({
        data: {
          userId: user.id,
          type: p.type,
          amount: p.amount,
          dueDate: p.dueDate,
          status: p.status,
          paidAt: p.status === 'Paid' ? new Date() : null,
        },
      });
    }
  }

  await prisma.holiday.createMany({
    data: [
      { name: 'Christmas Day', holidayDate: new Date('2026-12-25T00:00:00Z'), type: 'Public' },
      { name: 'New Year Day', holidayDate: new Date('2027-01-01T00:00:00Z'), type: 'Public' },
      { name: 'Republic Day', holidayDate: new Date('2027-01-26T00:00:00Z'), type: 'National' },
    ],
  });

  await prisma.calendarEvent.createMany({ data: seedData.calendarEvents });

  const teenu = Object.values(userMap).find((u) => u.role === 'user');
  if (teenu) {
    await prisma.employeeDocument.create({
      data: {
        userId: teenu.id,
        title: 'Signed Offer Letter',
        docType: 'Offer Letter',
        fileName: 'offer_letter.pdf',
        verified: true,
      },
    });
    await prisma.onboardingTask.createMany({
      data: [
        { userId: teenu.id, title: 'Upload government ID proof & resume', category: 'Documents', completed: true, completedAt: new Date() },
        { userId: teenu.id, title: `Generate official Employee ID (${teenu.employeeCode})`, category: 'Identity', completed: true, completedAt: new Date() },
        { userId: teenu.id, title: 'Read & acknowledge company rules and policies', category: 'Rules', completed: true, completedAt: new Date() },
      ],
    });
    await prisma.helpdeskTicket.create({
      data: {
        userId: teenu.id,
        category: 'Letter Request',
        letterType: 'Address Proof Letter',
        subject: 'Address proof letter for bank account',
        description: 'Need a signed address proof letter on Zyra letterhead.',
        priority: 'Medium',
        status: 'Open',
      },
    });
    await prisma.goal.create({
      data: {
        userId: teenu.id,
        title: 'Deliver Attendance & Leave v2 UI',
        description: 'Complete responsive UI across desktop and mobile.',
        targetDate: '2027-01-15',
        progress: 80,
      },
    });
  }

  const opening = await prisma.jobOpening.create({
    data: {
      title: 'Frontend React Engineer',
      department: 'Engineering',
      location: 'Bengaluru / Hybrid',
      openings: 2,
      salaryBand: '₹45,000 – ₹65,000/mo',
    },
  });
  await prisma.candidate.create({
    data: {
      openingId: opening.id,
      fullName: 'Meera Nair',
      email: 'meera.nair@example.com',
      phone: '+91 98450 11223',
      stage: 'Interview',
      notes: 'Strong React & CSS design systems background.',
    },
  });

  // Populate Phase 6 persistent Department, Designation, RoleDefinition, Permission & FK links
  const phase6Summary = await runPhase6Backfill(prisma);
  console.log('Phase 6 backfill summary:', phase6Summary);
  console.log('Seed completed.');
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
