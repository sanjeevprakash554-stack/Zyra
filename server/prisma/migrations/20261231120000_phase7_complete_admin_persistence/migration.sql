-- Zyra HRMS Phase 7 — Complete Admin Database Persistence (Strictly Additive)
-- Preserves all existing tables, columns, records, and Phase 7.1 Announcements.
-- Does not execute DROP TABLE, DROP COLUMN, TRUNCATE, or DELETE FROM.

-- 1. Extend existing enums additively (values are not referenced inside this migration)
ALTER TYPE "EmploymentStatus" ADD VALUE IF NOT EXISTS 'on_leave';
ALTER TYPE "LeaveStatus" ADD VALUE IF NOT EXISTS 'Cancelled';
ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'Failed';

-- 2. Create new enums
CREATE TYPE "ExpenseStatus" AS ENUM ('Draft', 'Pending', 'Approved', 'Rejected', 'Paid');
CREATE TYPE "PayrollRunStatus" AS ENUM ('Draft', 'Processing', 'Approved', 'Completed', 'Cancelled');

-- 3. Extend User with nullable/defaulted HR profile fields
ALTER TABLE "User"
  ADD COLUMN "phone" TEXT,
  ADD COLUMN "employmentType" TEXT DEFAULT 'Full-time',
  ADD COLUMN "workLocation" TEXT DEFAULT 'Office',
  ADD COLUMN "managerName" TEXT,
  ADD COLUMN "dateOfBirth" TIMESTAMP(3),
  ADD COLUMN "gender" TEXT DEFAULT 'Prefer not to say',
  ADD COLUMN "address" TEXT,
  ADD COLUMN "emergencyContact" TEXT,
  ADD COLUMN "avatarUrl" TEXT;

-- 4. Extend LeaveRequest with metadata, approval, rejection & cancellation tracking
ALTER TABLE "LeaveRequest"
  ADD COLUMN "leaveType" TEXT NOT NULL DEFAULT 'Personal',
  ADD COLUMN "startDate" TIMESTAMP(3),
  ADD COLUMN "endDate" TIMESTAMP(3),
  ADD COLUMN "days" DOUBLE PRECISION,
  ADD COLUMN "reviewedById" INTEGER,
  ADD COLUMN "reviewedAt" TIMESTAMP(3),
  ADD COLUMN "remark" TEXT,
  ADD COLUMN "rejectionReason" TEXT,
  ADD COLUMN "cancelledAt" TIMESTAMP(3),
  ADD COLUMN "cancellationReason" TEXT,
  ADD COLUMN "balanceDeducted" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX "LeaveRequest_userId_status_idx" ON "LeaveRequest"("userId", "status");
CREATE INDEX "LeaveRequest_status_createdAt_idx" ON "LeaveRequest"("status", "createdAt");
ALTER TABLE "LeaveRequest" ADD CONSTRAINT "LeaveRequest_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 5. Extend Payment with failed-payment tracking, retry history & resolution details
ALTER TABLE "Payment"
  ADD COLUMN "failureReason" TEXT,
  ADD COLUMN "retryCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "lastRetryAt" TIMESTAMP(3),
  ADD COLUMN "retryHistory" JSONB,
  ADD COLUMN "resolvedAt" TIMESTAMP(3),
  ADD COLUMN "resolvedById" INTEGER,
  ADD COLUMN "resolutionNote" TEXT,
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX "Payment_status_createdAt_idx" ON "Payment"("status", "createdAt");
CREATE INDEX "Payment_userId_status_idx" ON "Payment"("userId", "status");
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 6. Create SystemSetting (singleton keyed by 'default')
CREATE TABLE "SystemSetting" (
    "id" SERIAL NOT NULL,
    "key" TEXT NOT NULL DEFAULT 'default',
    "organizationName" TEXT NOT NULL DEFAULT 'Zyra',
    "industry" TEXT NOT NULL DEFAULT 'Information Technology',
    "teamSize" TEXT NOT NULL DEFAULT '1–20',
    "supportEmail" TEXT NOT NULL DEFAULT 'support@zyra.demo',
    "address" TEXT NOT NULL DEFAULT '',
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "workingDaysPerMonth" INTEGER NOT NULL DEFAULT 26,
    "workingHoursPerDay" DOUBLE PRECISION NOT NULL DEFAULT 8,
    "shiftStart" TEXT NOT NULL DEFAULT '09:00',
    "shiftEnd" TEXT NOT NULL DEFAULT '18:00',
    "lateGraceMinutes" INTEGER NOT NULL DEFAULT 15,
    "weeklyOffDays" TEXT[] DEFAULT ARRAY['Sun']::TEXT[],
    "casualLeaveQuota" INTEGER NOT NULL DEFAULT 8,
    "medicalLeaveQuota" INTEGER NOT NULL DEFAULT 6,
    "annualLeaveQuota" INTEGER NOT NULL DEFAULT 12,
    "leaveApprovalRequired" BOOLEAN NOT NULL DEFAULT true,
    "payCycleDay" INTEGER NOT NULL DEFAULT 30,
    "reimbursementApprovalRequired" BOOLEAN NOT NULL DEFAULT true,
    "announcementNotifications" BOOLEAN NOT NULL DEFAULT true,
    "payrollNotifications" BOOLEAN NOT NULL DEFAULT true,
    "leaveDecisionNotifications" BOOLEAN NOT NULL DEFAULT true,
    "sessionTimeoutMinutes" INTEGER NOT NULL DEFAULT 60,
    "mandatoryAttendanceAudit" BOOLEAN NOT NULL DEFAULT true,
    "updatedById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SystemSetting_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SystemSetting_key_key" ON "SystemSetting"("key");
ALTER TABLE "SystemSetting" ADD CONSTRAINT "SystemSetting_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 7. Create Expense table
CREATE TABLE "Expense" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "category" TEXT NOT NULL DEFAULT 'Operations',
    "vendor" TEXT NOT NULL DEFAULT '',
    "amount" DOUBLE PRECISION NOT NULL,
    "expenseDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "ExpenseStatus" NOT NULL DEFAULT 'Draft',
    "submittedById" INTEGER,
    "projectId" INTEGER,
    "documentRef" TEXT,
    "approvedById" INTEGER,
    "approvedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Expense_status_expenseDate_idx" ON "Expense"("status", "expenseDate");
CREATE INDEX "Expense_category_status_idx" ON "Expense"("category", "status");
CREATE INDEX "Expense_projectId_idx" ON "Expense"("projectId");
CREATE INDEX "Expense_submittedById_idx" ON "Expense"("submittedById");
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 8. Create PayrollRun and PayrollRunItem tables
CREATE TABLE "PayrollRun" (
    "id" SERIAL NOT NULL,
    "period" TEXT NOT NULL,
    "monthLabel" TEXT NOT NULL,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "employeeCount" INTEGER NOT NULL DEFAULT 0,
    "workingDays" INTEGER NOT NULL DEFAULT 26,
    "grossTotal" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "deductionsTotal" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "netTotal" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "paidCount" INTEGER NOT NULL DEFAULT 0,
    "pendingCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "status" "PayrollRunStatus" NOT NULL DEFAULT 'Draft',
    "notes" TEXT,
    "createdById" INTEGER,
    "approvedById" INTEGER,
    "processedAt" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PayrollRun_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PayrollRun_period_key" ON "PayrollRun"("period");
CREATE UNIQUE INDEX "PayrollRun_year_month_key" ON "PayrollRun"("year", "month");
CREATE INDEX "PayrollRun_status_createdAt_idx" ON "PayrollRun"("status", "createdAt");
ALTER TABLE "PayrollRun" ADD CONSTRAINT "PayrollRun_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PayrollRun" ADD CONSTRAINT "PayrollRun_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "PayrollRunItem" (
    "id" SERIAL NOT NULL,
    "payrollRunId" INTEGER NOT NULL,
    "userId" INTEGER,
    "employeeCode" TEXT NOT NULL,
    "employeeName" TEXT NOT NULL,
    "department" TEXT NOT NULL DEFAULT 'Unassigned',
    "designation" TEXT NOT NULL DEFAULT '—',
    "baseSalary" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "payableDays" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "proratedBasic" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "allowances" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "grossSalary" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "pfDeduction" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "profTax" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "deductions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "netSalary" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" "PaymentStatus" NOT NULL DEFAULT 'Pending',
    "paymentId" INTEGER,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PayrollRunItem_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PayrollRunItem_payrollRunId_userId_key" ON "PayrollRunItem"("payrollRunId", "userId");
CREATE INDEX "PayrollRunItem_payrollRunId_status_idx" ON "PayrollRunItem"("payrollRunId", "status");
CREATE INDEX "PayrollRunItem_userId_idx" ON "PayrollRunItem"("userId");
ALTER TABLE "PayrollRunItem" ADD CONSTRAINT "PayrollRunItem_payrollRunId_fkey" FOREIGN KEY ("payrollRunId") REFERENCES "PayrollRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PayrollRunItem" ADD CONSTRAINT "PayrollRunItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PayrollRunItem" ADD CONSTRAINT "PayrollRunItem_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 9. Create ProjectDocument table
CREATE TABLE "ProjectDocument" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER NOT NULL,
    "milestoneId" INTEGER,
    "originalName" TEXT NOT NULL,
    "storedName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "storagePath" TEXT NOT NULL,
    "storageDriver" TEXT NOT NULL DEFAULT 'local',
    "uploadedById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectDocument_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProjectDocument_storedName_key" ON "ProjectDocument"("storedName");
CREATE INDEX "ProjectDocument_projectId_createdAt_idx" ON "ProjectDocument"("projectId", "createdAt");
CREATE INDEX "ProjectDocument_milestoneId_idx" ON "ProjectDocument"("milestoneId");
CREATE INDEX "ProjectDocument_uploadedById_idx" ON "ProjectDocument"("uploadedById");
ALTER TABLE "ProjectDocument" ADD CONSTRAINT "ProjectDocument_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProjectDocument" ADD CONSTRAINT "ProjectDocument_milestoneId_fkey" FOREIGN KEY ("milestoneId") REFERENCES "ProjectMilestone"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ProjectDocument" ADD CONSTRAINT "ProjectDocument_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
