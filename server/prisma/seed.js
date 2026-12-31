const bcrypt = require('bcryptjs');
const ENV = require('../src/config/env');
const prisma = require('../src/config/db');
const seedData = require('../src/seed/seedData');
const { deriveEmploymentStatus } = require('../src/utils/payroll');

async function main() {
  if (process.env.SEED_IF_EMPTY === 'true') {
    const existingUsers = await prisma.user.count();
    if (existingUsers > 0) {
      console.log(`Database already has ${existingUsers} user(s); skipping seed.`);
      return;
    }
  }

  console.log(`Seeding ${ENV.APP_NAME} HRMS database...`);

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
        monthlySalary: u.monthlySalary,
        joiningDate: new Date(u.joiningDate),
        employmentStatus: deriveEmploymentStatus({ joiningDate: u.joiningDate }),
        presentDays: u.presentDays,
        paidLeaves: u.paidLeaves,
        holidays: u.holidays,
        halfDays: u.halfDays,
      },
    });
    userMap[u.email] = created;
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

  await prisma.calendarEvent.createMany({ data: seedData.calendarEvents });
  console.log('Seed completed.');
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
