import { useEffect, useMemo } from 'react';
import { CheckSquare, Clock, Download, FileCheck, IndianRupee, Printer } from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { formatMinutesToHours } from '../../../utils/dateTime';
import {
  calculateGrossSalary,
  calculateNetSalary,
  calculatePayableDays,
  formatINR,
} from '../../../utils/payroll';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';
import ProgressBar from '../../../components/ui/ProgressBar';
import StatCard from '../../../components/ui/StatCard';

const STATUS_LABELS = {
  active: { label: 'Active', tone: 'green' },
  onboarding: { label: 'Onboarding', tone: 'blue' },
  notice_period: { label: 'Notice period', tone: 'orange' },
  exited: { label: 'Exited', tone: 'red' },
};

export default function ReportsPage() {
  const {
    tasks,
    staff,
    employees,
    leaves,
    payments,
    attendanceRecords,
    reportMetrics,
    refreshWorkspace,
  } = useWorkspace();

  useEffect(() => {
    refreshWorkspace();
  }, [refreshWorkspace]);

  const recordById = useMemo(() => {
    const map = new Map();
    (attendanceRecords || []).forEach((r) => map.set(r.id, r));
    return map;
  }, [attendanceRecords]);

  const employeeRows = useMemo(
    () =>
      staff.map((m) => {
        const rec = recordById.get(m.id);
        const matchedEmp = employees.find((e) => e.id === m.id || e.name === m.n);
        const todayMinutes = rec?.todayMinutes || 0;
        const isWorkingNow = Boolean(rec?.isWorkingNow);
        const payableDays = calculatePayableDays(m);
        const gross = calculateGrossSalary(m);
        const net = calculateNetSalary(m);
        const dept = m.department || matchedEmp?.department || 'General';
        const statusInfo = STATUS_LABELS[m.employmentStatus] || {
          label: matchedEmp?.status || 'Active',
          tone: 'green',
        };

        return {
          id: m.id,
          name: m.n,
          department: dept,
          todayMinutes,
          isWorkingNow,
          presentDays: m.p || 0,
          paidLeaves: m.l || 0,
          payableDays,
          gross,
          net,
          statusLabel: isWorkingNow ? 'Working now' : statusInfo.label,
          statusTone: isWorkingNow ? 'green' : statusInfo.tone,
        };
      }),
    [staff, employees, recordById]
  );

  const departmentRows = useMemo(() => {
    const groups = new Map();
    employeeRows.forEach((row) => {
      const existing = groups.get(row.department) || {
        department: row.department,
        count: 0,
        checkedInToday: 0,
        daysSum: 0,
        netPayroll: 0,
      };
      existing.count += 1;
      if (row.todayMinutes > 0 || row.isWorkingNow) existing.checkedInToday += 1;
      existing.daysSum += row.presentDays;
      existing.netPayroll += row.net;
      groups.set(row.department, existing);
    });
    return Array.from(groups.values()).sort((a, b) => b.count - a.count);
  }, [employeeRows]);

  const totalStaff = reportMetrics?.employeesTotal ?? employeeRows.length;
  const activeEmployees =
    reportMetrics?.activeEmployees ??
    employeeRows.filter((r) => r.statusLabel !== 'Exited' && r.statusLabel !== 'Notice period')
      .length;
  const checkedInToday =
    reportMetrics?.checkedInTodayCount ??
    employeeRows.filter((r) => r.todayMinutes > 0 || r.isWorkingNow).length;
  const workingNow =
    reportMetrics?.workingNowCount ?? employeeRows.filter((r) => r.isWorkingNow).length;
  const todayAttendancePct = activeEmployees
    ? Math.min(100, Math.round((checkedInToday / activeEmployees) * 100))
    : 0;

  const totalGross =
    reportMetrics?.totalGrossPayroll ?? employeeRows.reduce((s, r) => s + r.gross, 0);
  const totalNet = reportMetrics?.totalNetPayroll ?? employeeRows.reduce((s, r) => s + r.net, 0);
  const avgPayableDays =
    reportMetrics?.avgPayableDays ??
    (employeeRows.length
      ? Math.round(
          (employeeRows.reduce((s, r) => s + r.payableDays, 0) / employeeRows.length) * 10
        ) / 10
      : 0);

  const pendingLeaves =
    reportMetrics?.leavesPending ?? leaves.filter((l) => l.status === 'Pending').length;
  const approvedLeaves =
    reportMetrics?.leavesApproved ?? leaves.filter((l) => l.status === 'Approved').length;
  const rejectedLeaves =
    reportMetrics?.leavesRejected ?? leaves.filter((l) => l.status === 'Rejected').length;

  const paidAmount =
    reportMetrics?.paymentsPaidAmount ??
    payments.filter((p) => p.status === 'Paid').reduce((s, p) => s + (p.amount || 0), 0);
  const pendingAmount =
    reportMetrics?.paymentsPendingAmount ??
    payments.filter((p) => p.status === 'Pending').reduce((s, p) => s + (p.amount || 0), 0);

  const totalTasks = reportMetrics?.tasksTotal ?? tasks.length;
  const doneTasks =
    reportMetrics?.tasksCompleted ?? tasks.filter((t) => t.status === 'Completed').length;
  const openTasks = reportMetrics?.tasksOpen ?? Math.max(0, totalTasks - doneTasks);
  const taskPct =
    reportMetrics?.completionPercent ??
    (totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0);

  function handleDownloadCsv() {
    const headers = [
      'Employee',
      'Department',
      'Today Hours',
      'Days Worked (Month)',
      'Paid Leaves',
      'Payable Days',
      'Gross Salary',
      'Net Salary',
      'Status',
    ];
    const lines = [
      headers.join(','),
      ...employeeRows.map((r) =>
        [
          `"${String(r.name).replace(/"/g, '""')}"`,
          `"${String(r.department).replace(/"/g, '""')}"`,
          r.todayMinutes ? formatMinutesToHours(r.todayMinutes) : '0h 00m',
          r.presentDays,
          r.paidLeaves,
          r.payableDays,
          r.gross,
          r.net,
          `"${r.statusLabel}"`,
        ].join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `zyra-hr-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>Reports</h1>
          <div className="muted">
            Clear breakdown of daily attendance, leave pipeline, monthly payroll, and task delivery.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn secondary" onClick={handleDownloadCsv}>
            <Download size={15} /> Download CSV
          </button>
          <button type="button" className="btn secondary" onClick={() => window.print()}>
            <Printer size={15} /> Print report
          </button>
        </div>
      </div>

      <div className="grid stats">
        <StatCard
          label="Checked in today"
          value={`${checkedInToday} / ${totalStaff}`}
          note={`${workingNow} working now · ${activeEmployees} active staff`}
          icon={<Clock size={17} />}
        />
        <StatCard
          label="Monthly net payroll"
          value={formatINR(totalNet)}
          note={`Gross ${formatINR(totalGross)} · avg ${avgPayableDays} payable days`}
          icon={<IndianRupee size={17} />}
        />
        <StatCard
          label="Leave requests"
          value={`${pendingLeaves} pending`}
          note={`${approvedLeaves} approved · ${rejectedLeaves} rejected`}
          icon={<FileCheck size={17} />}
        />
        <StatCard
          label="Tasks completed"
          value={`${taskPct}%`}
          note={`${doneTasks} of ${totalTasks} completed · ${openTasks} open`}
          icon={<CheckSquare size={17} />}
        />
      </div>

      <div className="grid two" style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="section-head">
            <h2>Department summary</h2>
            <Pill tone="blue">{departmentRows.length} departments</Pill>
          </div>
          <DataTable headers={['Department', 'Staff', 'Checked in today', 'Avg days', 'Net payroll']}>
            {departmentRows.length ? (
              departmentRows.map((d) => (
                <tr key={d.department}>
                  <td>
                    <b>{d.department}</b>
                  </td>
                  <td>{d.count}</td>
                  <td>
                    {d.checkedInToday} / {d.count}
                  </td>
                  <td>{Math.round((d.daysSum / d.count) * 10) / 10} d</td>
                  <td>
                    <b>{formatINR(d.netPayroll)}</b>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="muted">
                  No department data available.
                </td>
              </tr>
            )}
          </DataTable>
        </div>

        <div className="card">
          <div className="section-head">
            <h2>Operations &amp; payouts</h2>
            <Pill tone="green">Live workspace</Pill>
          </div>

          <div style={{ marginBottom: 14 }}>
            <div className="section-head" style={{ marginBottom: 6 }}>
              <span className="muted" style={{ fontSize: 13 }}>
                Today&apos;s attendance check-in rate ({checkedInToday} of {activeEmployees} active)
              </span>
              <b>{todayAttendancePct}%</b>
            </div>
            <ProgressBar percent={todayAttendancePct} />
          </div>

          <div style={{ marginBottom: 14 }}>
            <div className="section-head" style={{ marginBottom: 6 }}>
              <span className="muted" style={{ fontSize: 13 }}>
                Task completion ({doneTasks} of {totalTasks} tasks)
              </span>
              <b>{taskPct}%</b>
            </div>
            <ProgressBar percent={taskPct} />
          </div>

          <div className="activity">
            <div className="activity-main">
              <b>Payments settled</b>
              <small>Completed salary &amp; reimbursement payouts</small>
            </div>
            <b>{formatINR(paidAmount)}</b>
          </div>

          <div className="activity">
            <div className="activity-main">
              <b>Payments pending</b>
              <small>Awaiting payout settlement</small>
            </div>
            <b>{formatINR(pendingAmount)}</b>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="section-head">
          <h2>Employee attendance &amp; payroll breakdown</h2>
          <Pill tone="green">{employeeRows.length} employees</Pill>
        </div>
        <DataTable
          headers={[
            'Employee',
            'Department',
            'Today hours',
            'Days worked',
            'Paid leaves',
            'Payable days',
            'Net salary',
            'Status',
          ]}
        >
          {employeeRows.length ? (
            employeeRows.map((row) => (
              <tr key={row.id}>
                <td>
                  <b>{row.name}</b>
                </td>
                <td>{row.department}</td>
                <td>{row.todayMinutes ? formatMinutesToHours(row.todayMinutes) : '—'}</td>
                <td>{row.presentDays} days</td>
                <td>{row.paidLeaves}</td>
                <td>{row.payableDays}</td>
                <td>
                  <b>{formatINR(row.net)}</b>
                </td>
                <td>
                  <Pill tone={row.statusTone}>{row.statusLabel}</Pill>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={8} className="muted">
                No employee records found.
              </td>
            </tr>
          )}
        </DataTable>
      </div>

      <p className="footer-note">
        All figures update live from PostgreSQL attendance logs, leave approvals, payroll settings,
        and payments.
      </p>
    </div>
  );
}
