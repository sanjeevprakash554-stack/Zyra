import { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  CheckSquare,
  Download,
  FileSpreadsheet,
  IndianRupee,
  Printer,
  RefreshCw,
  TrendingUp,
  Users,
} from 'lucide-react';
import { BRAND } from '../../../config/brand';
import { ENV } from '../../../config/env';
import {
  ATTENDANCE_MONTH_OPTIONS,
  buildAdminAttendanceRecords,
} from '../../../seed/admin.seed';
import { formatINR } from '../../../utils/payroll';
import { useToast } from '../../../context/ToastContext';
import StatCard from '../../../components/ui/StatCard';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';
import ProgressBar from '../../../components/ui/ProgressBar';
import AdminPageHeader from '../components/AdminPageHeader';
import FilterBar from '../components/FilterBar';
import EmptyState from '../components/EmptyState';
import SimpleBarChart from '../components/SimpleBarChart';
import {
  fetchAdminReportsDepartments,
  fetchAdminReportsOverview,
  isApiMode,
} from '../services/adminApi';
import { useAdminStore } from '../services/adminStore';

function formatCompactINR(value) {
  const abs = Math.abs(Number(value) || 0);
  const prefix = value < 0 ? '-' : '';
  if (abs >= 100000) return `${prefix}₹${(abs / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${prefix}₹${Math.round(abs / 1000)}K`;
  return formatINR(value);
}

function csvEscape(val) {
  const s = String(val ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

function downloadCsv(csv, filename) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function shortDeptLabel(name = '') {
  return name.length > 10 ? `${name.slice(0, 9)}…` : name;
}

export default function AdminReportsPage() {
  const {
    token,
    dataMode,
    employees,
    staff,
    attendanceRecords,
    adminLeaves,
    leaveBalances,
    payrollRows,
    projects,
    payments,
    tasks,
    companyExpenses,
    financeTrend,
  } = useAdminStore();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('workforce');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [selectedMonthKey, setSelectedMonthKey] = useState('2026-12');
  const [loading, setLoading] = useState(false);
  const [apiOverview, setApiOverview] = useState(null);
  const [apiDepartments, setApiDepartments] = useState(null);

  const monthOption = useMemo(
    () =>
      ATTENDANCE_MONTH_OPTIONS.find((m) => m.key === selectedMonthKey) ||
      ATTENDANCE_MONTH_OPTIONS[2],
    [selectedMonthKey]
  );

  async function loadApiReports(showFeedback = false) {
    if (!isApiMode() || !token) return;
    setLoading(true);
    try {
      const params = {
        department: departmentFilter,
        month: monthOption.monthIndex + 1,
        year: monthOption.year,
      };
      const [overviewRes, deptRes] = await Promise.all([
        fetchAdminReportsOverview(params, token),
        fetchAdminReportsDepartments(
          { month: monthOption.monthIndex + 1, year: monthOption.year },
          token
        ),
      ]);
      setApiOverview(overviewRes);
      setApiDepartments(Array.isArray(deptRes?.departments) ? deptRes.departments : null);
      if (showFeedback) showToast('Reports refreshed from server');
    } catch (err) {
      showToast(err.message || 'Unable to reach Reports API; showing workspace data');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (dataMode === 'api' && token) {
      loadApiReports(false);
    }
  }, [dataMode, token, departmentFilter, selectedMonthKey]);

  const departmentOptions = useMemo(() => {
    const unique = Array.from(new Set(employees.map((e) => e.department).filter(Boolean))).sort();
    return [
      { value: 'all', label: 'All departments' },
      ...unique.map((d) => ({ value: d, label: d })),
    ];
  }, [employees]);

  const monthAttendanceRows = useMemo(() => {
    if (dataMode === 'api') return attendanceRecords;
    return buildAdminAttendanceRecords(
      employees,
      staff,
      ENV.WORKING_DAYS_PER_MONTH,
      monthOption.key
    );
  }, [dataMode, attendanceRecords, employees, staff, monthOption.key]);

  // Scoped datasets filtered by selected department
  const scopedEmployees = useMemo(
    () =>
      departmentFilter === 'all'
        ? employees
        : employees.filter((e) => e.department === departmentFilter),
    [employees, departmentFilter]
  );

  const scopedAttendance = useMemo(
    () =>
      departmentFilter === 'all'
        ? monthAttendanceRows
        : monthAttendanceRows.filter((r) => r.department === departmentFilter),
    [monthAttendanceRows, departmentFilter]
  );

  const scopedLeaves = useMemo(
    () =>
      departmentFilter === 'all'
        ? adminLeaves
        : adminLeaves.filter((l) => l.department === departmentFilter),
    [adminLeaves, departmentFilter]
  );

  const scopedBalances = useMemo(
    () =>
      departmentFilter === 'all'
        ? leaveBalances
        : leaveBalances.filter((b) => b.department === departmentFilter),
    [leaveBalances, departmentFilter]
  );

  const scopedPayroll = useMemo(
    () =>
      departmentFilter === 'all'
        ? payrollRows
        : payrollRows.filter((r) => r.department === departmentFilter),
    [payrollRows, departmentFilter]
  );

  const reportSummary = useMemo(() => {
    const activeCount = scopedEmployees.filter((e) => e.status === 'Active').length;
    const onLeaveCount = scopedEmployees.filter((e) => e.status === 'On Leave').length;
    const inactiveCount = scopedEmployees.filter((e) => e.status === 'Inactive').length;

    const avgAttendance = scopedAttendance.length
      ? Math.round(
          scopedAttendance.reduce((a, r) => a + (r.rate || 0), 0) / scopedAttendance.length
        )
      : 0;

    const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
    const taskCompletionPct = tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0;

    const allMilestones = projects.flatMap((p) => p.m);
    const contractValue = allMilestones.reduce((a, m) => a + (m.amount || 0), 0);
    const received = allMilestones
      .filter((m) => m.status === 'Paid')
      .reduce((a, m) => a + (m.amount || 0), 0);
    const collectionPct = contractValue ? Math.round((received / contractValue) * 100) : 0;

    const paidPayroll = payrollRows
      .filter((r) => r.status === 'Paid')
      .reduce((a, r) => a + (r.netSalary || 0), 0);
    const paidNonSalary = payments
      .filter((p) => p.type !== 'Salary' && p.status === 'Paid')
      .reduce((a, p) => a + (p.amount || 0), 0);
    const paidOperating = companyExpenses
      .filter((e) => e.status === 'Paid')
      .reduce((a, e) => a + (e.amount || 0), 0);
    const netCashFlow = Math.round((received - (paidPayroll + paidNonSalary + paidOperating)) * 100) / 100;

    return {
      totalEmployees: apiOverview?.workforce?.total ?? scopedEmployees.length,
      activeCount: apiOverview?.workforce?.active ?? activeCount,
      onLeaveCount,
      inactiveCount: apiOverview?.workforce?.inactive ?? inactiveCount,
      avgAttendance: apiOverview?.attendance?.avgRate ?? avgAttendance,
      tasksTotal: apiOverview?.tasks?.total ?? tasks.length,
      completedTasks: apiOverview?.tasks?.completed ?? completedTasks,
      taskCompletionPct: apiOverview?.tasks?.completionPct ?? taskCompletionPct,
      contractValue: apiOverview?.finance?.contractValue ?? contractValue,
      received: apiOverview?.finance?.received ?? received,
      collectionPct: apiOverview?.finance?.collectionPct ?? collectionPct,
      netCashFlow,
      leavesPending: scopedLeaves.filter((l) => l.status === 'Pending').length,
      leavesApproved: scopedLeaves.filter((l) => l.status === 'Approved').length,
      leavesRejected: scopedLeaves.filter((l) => l.status === 'Rejected').length,
    };
  }, [
    apiOverview,
    scopedEmployees,
    scopedAttendance,
    scopedLeaves,
    tasks,
    projects,
    payrollRows,
    payments,
    companyExpenses,
  ]);

  const departmentRollup = useMemo(() => {
    if (Array.isArray(apiDepartments)) {
      return departmentFilter === 'all'
        ? apiDepartments
        : apiDepartments.filter((d) => d.department === departmentFilter);
    }

    const depts = new Map();
    scopedEmployees.forEach((emp) => {
      const key = emp.department || 'Unassigned';
      if (!depts.has(key)) {
        depts.set(key, {
          department: key,
          headcount: 0,
          attSum: 0,
          attCount: 0,
          leaveUsed: 0,
          leavePending: 0,
          grossPayroll: 0,
          deductions: 0,
          netPayroll: 0,
        });
      }
      depts.get(key).headcount += 1;
    });

    scopedAttendance.forEach((r) => {
      const row = depts.get(r.department);
      if (row) {
        row.attSum += r.rate || 0;
        row.attCount += 1;
      }
    });

    scopedBalances.forEach((b) => {
      const row = depts.get(b.department);
      if (row) {
        row.leaveUsed += b.used || 0;
        row.leavePending += b.pendingDays || 0;
      }
    });

    scopedPayroll.forEach((p) => {
      const row = depts.get(p.department);
      if (row) {
        row.grossPayroll += p.grossSalary || 0;
        row.deductions += p.deductions || 0;
        row.netPayroll += p.netSalary || 0;
      }
    });

    return Array.from(depts.values())
      .map((d) => ({
        department: d.department,
        chartLabel: shortDeptLabel(d.department),
        headcount: d.headcount,
        avgAttendance: d.attCount ? Math.round(d.attSum / d.attCount) : 0,
        leaveUsed: d.leaveUsed,
        leavePending: d.leavePending,
        grossPayroll: Math.round(d.grossPayroll * 100) / 100,
        deductions: Math.round(d.deductions * 100) / 100,
        netPayroll: Math.round(d.netPayroll * 100) / 100,
      }))
      .sort((a, b) => b.headcount - a.headcount || b.netPayroll - a.netPayroll);
  }, [
    apiDepartments,
    departmentFilter,
    scopedEmployees,
    scopedAttendance,
    scopedBalances,
    scopedPayroll,
  ]);

  const taskStatusSummary = useMemo(() => {
    const statuses = ['To Do', 'In Progress', 'Review', 'Completed'];
    const total = tasks.length || 1;
    return statuses.map((status) => {
      const count = tasks.filter((t) => t.status === status).length;
      return { status, count, share: Math.round((count / total) * 100) };
    });
  }, [tasks]);

  const assigneeWorkload = useMemo(() => {
    const map = {};
    tasks.forEach((t) => {
      const name = t.assignee || 'Unassigned';
      if (!map[name]) map[name] = { name, total: 0, completed: 0, open: 0 };
      map[name].total += 1;
      if (t.status === 'Completed') map[name].completed += 1;
      else map[name].open += 1;
    });
    return Object.values(map).map((a) => ({
      ...a,
      pct: a.total ? Math.round((a.completed / a.total) * 100) : 0,
    }));
  }, [tasks]);

  function resetFilters() {
    setDepartmentFilter('all');
    setSelectedMonthKey('2026-12');
  }

  function handleRefresh() {
    if (dataMode === 'api') {
      loadApiReports(true);
    } else {
      showToast(`Reports refreshed for ${monthOption.label} (demo data)`);
    }
  }

  function handleExportCsv() {
    let headers = [];
    let rows = [];
    let suffix = activeTab;

    if (activeTab === 'workforce') {
      headers = ['Department', 'Headcount', 'Avg Attendance %'];
      rows = departmentRollup.map((d) => [d.department, d.headcount, d.avgAttendance]);
    } else if (activeTab === 'leaves') {
      headers = ['Emp ID', 'Employee', 'Department', 'Quota', 'Used', 'Pending', 'Remaining', 'Utilization %'];
      rows = scopedBalances.map((b) => [
        b.employeeCode,
        b.fullName,
        b.department,
        b.quota,
        b.used,
        b.pendingDays,
        b.remaining,
        b.utilizationPct,
      ]);
    } else if (activeTab === 'tasks') {
      headers = ['Assignee', 'Total Tasks', 'Completed', 'Open', 'Completion %'];
      rows = assigneeWorkload.map((a) => [a.name, a.total, a.completed, a.open, a.pct]);
    } else {
      headers = ['Department', 'Headcount', 'Gross Payroll', 'Deductions', 'Net Payroll'];
      rows = departmentRollup.map((d) => [
        d.department,
        d.headcount,
        d.grossPayroll,
        d.deductions,
        d.netPayroll,
      ]);
    }

    const csv = [headers, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n');
    downloadCsv(csv, `${BRAND.NAME.toLowerCase()}-report-${suffix}-${monthOption.key}.csv`);
    showToast(`Exported ${suffix} report CSV`);
  }

  function handleExportExcel() {
    const wb = XLSX.utils.book_new();

    const workforceSheet = XLSX.utils.json_to_sheet(
      departmentRollup.map((d) => ({
        Department: d.department,
        Headcount: d.headcount,
        'Avg Attendance %': d.avgAttendance,
        'Leave Used Days': d.leaveUsed,
        'Leave Pending Days': d.leavePending,
      }))
    );
    XLSX.utils.book_append_sheet(wb, workforceSheet, 'Workforce & Attendance');

    const leaveSheet = XLSX.utils.json_to_sheet(
      scopedBalances.map((b) => ({
        'Emp ID': b.employeeCode,
        Employee: b.fullName,
        Department: b.department,
        Quota: b.quota,
        Used: b.used,
        Pending: b.pendingDays,
        Remaining: b.remaining,
        'Utilization %': b.utilizationPct,
      }))
    );
    XLSX.utils.book_append_sheet(wb, leaveSheet, 'Leave Utilization');

    const taskSheet = XLSX.utils.json_to_sheet(
      assigneeWorkload.map((a) => ({
        Assignee: a.name,
        Total: a.total,
        Completed: a.completed,
        Open: a.open,
        'Completion %': a.pct,
      }))
    );
    XLSX.utils.book_append_sheet(wb, taskSheet, 'Tasks & Delivery');

    const financeSheet = XLSX.utils.json_to_sheet(
      departmentRollup.map((d) => ({
        Department: d.department,
        Headcount: d.headcount,
        'Gross Payroll (INR)': d.grossPayroll,
        'Deductions (INR)': d.deductions,
        'Net Payroll (INR)': d.netPayroll,
      }))
    );
    XLSX.utils.book_append_sheet(wb, financeSheet, 'Finance & Payroll');

    XLSX.writeFile(wb, `${BRAND.NAME.toLowerCase()}-executive-report-${monthOption.key}.xlsx`);
    showToast('Downloaded multi-sheet Excel report');
  }

  return (
    <div className="admin-page">
      <AdminPageHeader
        title="Reports & analytics"
        subtitle={`Cross-module executive insights across workforce, attendance, leaves, tasks, and finance (${monthOption.label})`}
        badge={dataMode === 'api' ? 'Live API' : 'Demo mode'}
        badgeTone={dataMode === 'api' ? 'green' : 'blue'}
        actions={
          <>
            <button
              type="button"
              className="btn secondary"
              onClick={handleRefresh}
              disabled={loading}
            >
              <RefreshCw size={15} className={loading ? 'admin-spin' : ''} />
              Refresh
            </button>
            <button type="button" className="btn secondary" onClick={() => window.print()}>
              <Printer size={15} />
              Print
            </button>
            <button type="button" className="btn secondary" onClick={handleExportCsv}>
              <Download size={15} />
              Export CSV
            </button>
            <button type="button" className="btn" onClick={handleExportExcel}>
              <FileSpreadsheet size={15} />
              Export Excel
            </button>
          </>
        }
      />

      {/* Executive KPI Strip */}
      <section className="admin-kpi-grid" aria-label="Cross-module report KPIs">
        <div className="admin-kpi-card">
          <StatCard
            label="Workforce headcount"
            value={reportSummary.totalEmployees}
            note={`${reportSummary.activeCount} active · ${reportSummary.onLeaveCount} on leave · ${reportSummary.inactiveCount} inactive`}
            icon={<Users size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-green">
          <StatCard
            label="Avg attendance rate"
            value={`${reportSummary.avgAttendance}%`}
            note={`Snapshot: ${monthOption.label}`}
            icon={<TrendingUp size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-orange">
          <StatCard
            label="Task completion"
            value={`${reportSummary.taskCompletionPct}%`}
            note={`${reportSummary.completedTasks} of ${reportSummary.tasksTotal} tasks completed`}
            icon={<CheckSquare size={17} />}
          />
        </div>
        <div className={`admin-kpi-card ${reportSummary.netCashFlow >= 0 ? 'tone-green' : 'tone-red'}`}>
          <StatCard
            label="Net cash flow"
            value={formatINR(reportSummary.netCashFlow)}
            note={`Revenue collected: ${reportSummary.collectionPct}%`}
            icon={<IndianRupee size={17} />}
          />
        </div>
      </section>

      {/* Main Tabbed Analytics Card */}
      <section className="card">
        <div className="admin-tabs" role="tablist" aria-label="Report categories">
          {[
            { key: 'workforce', label: 'Workforce & attendance' },
            { key: 'leaves', label: 'Leave utilization' },
            { key: 'tasks', label: 'Tasks & delivery' },
            { key: 'finance', label: 'Finance & payroll' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              className={`admin-tab-btn ${activeTab === tab.key ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <FilterBar
          filters={[
            {
              key: 'month',
              label: 'Select report month',
              value: selectedMonthKey,
              onChange: setSelectedMonthKey,
              options: ATTENDANCE_MONTH_OPTIONS.map((m) => ({ value: m.key, label: m.label })),
            },
            {
              key: 'department',
              label: 'Filter by department',
              value: departmentFilter,
              onChange: setDepartmentFilter,
              options: departmentOptions,
            },
          ]}
          onReset={resetFilters}
        />

        {/* Tab 1: Workforce & Attendance */}
        {activeTab === 'workforce' && (
          <div className="admin-page">
            <div className="admin-grid-2-asym">
              <div className="card">
                <div className="section-head">
                  <div className="admin-card-title-group">
                    <h2>Department attendance rate</h2>
                    <small>Average payable-day rate for {monthOption.label}</small>
                  </div>
                </div>
                {departmentRollup.length ? (
                  <SimpleBarChart
                    data={departmentRollup.map((d) => ({
                      label: d.chartLabel || shortDeptLabel(d.department),
                      rate: d.avgAttendance,
                    }))}
                    series={[{ key: 'rate', label: 'Attendance %', color: 'brand' }]}
                    maxValue={100}
                    formatValue={(v) => `${v}%`}
                    showValues
                    ariaLabel="Department attendance rate bar chart"
                  />
                ) : (
                  <EmptyState title="No department data" description="Adjust filters to view report data." />
                )}
              </div>

              <div className="card">
                <div className="section-head">
                  <div className="admin-card-title-group">
                    <h2>Lifecycle status mix</h2>
                    <small>Current workforce composition</small>
                  </div>
                </div>
                {[
                  { label: 'Active', count: reportSummary.activeCount, tone: 'green' },
                  { label: 'On Leave', count: reportSummary.onLeaveCount, tone: 'orange' },
                  { label: 'Inactive', count: reportSummary.inactiveCount, tone: 'red' },
                ].map((item) => {
                  const pct = reportSummary.totalEmployees
                    ? Math.round((item.count / reportSummary.totalEmployees) * 100)
                    : 0;
                  return (
                    <div key={item.label} style={{ marginBottom: 12 }}>
                      <div className="admin-dept-row-head">
                        <Pill tone={item.tone}>{item.label}</Pill>
                        <span>
                          {item.count} ({pct}%)
                        </span>
                      </div>
                      <ProgressBar percent={pct} />
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="card">
              <div className="section-head">
                <div className="admin-card-title-group">
                  <h2>Department workforce summary</h2>
                  <small>Aggregated headcount and attendance performance</small>
                </div>
              </div>
              {departmentRollup.length ? (
                <DataTable headers={['Department', 'Headcount', 'Avg attendance', 'Leave used', 'Pending leave']}>
                  {departmentRollup.map((d) => (
                    <tr key={d.department}>
                      <td>
                        <b>{d.department}</b>
                      </td>
                      <td>{d.headcount}</td>
                      <td className="admin-progress-cell">
                        <span>{d.avgAttendance}%</span>
                        <ProgressBar percent={d.avgAttendance} />
                      </td>
                      <td>{d.leaveUsed} days</td>
                      <td>{d.leavePending} days</td>
                    </tr>
                  ))}
                </DataTable>
              ) : (
                <EmptyState title="No matching departments" description="Try resetting filters." />
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Leave Utilization */}
        {activeTab === 'leaves' && (
          <div className="admin-page">
            <div className="admin-grid-2-asym">
              <div className="card">
                <div className="section-head">
                  <div className="admin-card-title-group">
                    <h2>Department leave usage</h2>
                    <small>Used vs pending leave days</small>
                  </div>
                </div>
                {departmentRollup.length ? (
                  <SimpleBarChart
                    data={departmentRollup.map((d) => ({
                      label: d.chartLabel || shortDeptLabel(d.department),
                      used: d.leaveUsed,
                      pending: d.leavePending,
                    }))}
                    series={[
                      { key: 'used', label: 'Used days', color: 'brand' },
                      { key: 'pending', label: 'Pending days', color: 'orange' },
                    ]}
                    formatValue={(v) => `${v}d`}
                    ariaLabel="Department leave used versus pending days"
                  />
                ) : (
                  <EmptyState title="No leave data" description="Adjust filters to view report data." />
                )}
              </div>

              <div className="card">
                <div className="section-head">
                  <div className="admin-card-title-group">
                    <h2>Request status summary</h2>
                    <small>{scopedLeaves.length} total leave requests in scope</small>
                  </div>
                </div>
                <div className="admin-detail-row">
                  <span>Pending review</span>
                  <Pill tone="orange">{reportSummary.leavesPending}</Pill>
                </div>
                <div className="admin-detail-row">
                  <span>Approved</span>
                  <Pill tone="green">{reportSummary.leavesApproved}</Pill>
                </div>
                <div className="admin-detail-row">
                  <span>Rejected</span>
                  <Pill tone="red">{reportSummary.leavesRejected}</Pill>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="section-head">
                <div className="admin-card-title-group">
                  <h2>Employee leave utilization</h2>
                  <small>Annual quota consumption across tracked employees</small>
                </div>
              </div>
              {scopedBalances.length ? (
                <DataTable headers={['Emp ID', 'Employee', 'Department', 'Quota', 'Used', 'Pending', 'Remaining', 'Utilization']}>
                  {scopedBalances.map((b) => (
                    <tr key={b.id}>
                      <td>
                        <span className="admin-emp-code">{b.employeeCode}</span>
                      </td>
                      <td>
                        <b>{b.fullName}</b>
                      </td>
                      <td>{b.department}</td>
                      <td>{b.quota}</td>
                      <td>{b.used}</td>
                      <td>{b.pendingDays}</td>
                      <td>
                        <b>{b.remaining}</b>
                      </td>
                      <td className="admin-progress-cell">
                        <span>{b.utilizationPct}%</span>
                        <ProgressBar percent={b.utilizationPct} />
                      </td>
                    </tr>
                  ))}
                </DataTable>
              ) : (
                <EmptyState title="No leave balance rows" description="Try resetting filters." />
              )}
            </div>
          </div>
        )}

        {/* Tab 3: Tasks & Delivery */}
        {activeTab === 'tasks' && (
          <div className="admin-page">
            <div className="admin-grid-2">
              <div className="card">
                <div className="section-head">
                  <div className="admin-card-title-group">
                    <h2>Task status distribution</h2>
                    <small>{tasks.length} tasks across active projects</small>
                  </div>
                </div>
                {taskStatusSummary.map((st) => (
                  <div key={st.status} style={{ marginBottom: 12 }}>
                    <div className="admin-dept-row-head">
                      <b>{st.status}</b>
                      <span>
                        {st.count} ({st.share}%)
                      </span>
                    </div>
                    <ProgressBar percent={st.share} />
                  </div>
                ))}
              </div>

              <div className="card">
                <div className="section-head">
                  <div className="admin-card-title-group">
                    <h2>Assignee workload</h2>
                    <small>Task completion ratio per team member</small>
                  </div>
                </div>
                <DataTable headers={['Assignee', 'Total', 'Completed', 'Open', 'Progress']}>
                  {assigneeWorkload.map((a) => (
                    <tr key={a.name}>
                      <td>
                        <b>{a.name}</b>
                      </td>
                      <td>{a.total}</td>
                      <td>{a.completed}</td>
                      <td>{a.open}</td>
                      <td className="admin-progress-cell">
                        <span>{a.pct}%</span>
                        <ProgressBar percent={a.pct} />
                      </td>
                    </tr>
                  ))}
                </DataTable>
              </div>
            </div>

            <div className="card">
              <div className="section-head">
                <div className="admin-card-title-group">
                  <h2>Project collection progress</h2>
                  <small>Milestone settlement overview</small>
                </div>
              </div>
              <DataTable headers={['Project', 'Contract value', 'Collected', 'Remaining', 'Progress']}>
                {projects.map((p) => {
                  const total = p.m.reduce((a, m) => a + (m.amount || 0), 0);
                  const paid = p.m.filter((m) => m.status === 'Paid').reduce((a, m) => a + (m.amount || 0), 0);
                  const pct = total ? Math.round((paid / total) * 100) : 0;
                  return (
                    <tr key={p.id}>
                      <td>
                        <b>{p.n}</b>
                      </td>
                      <td>{formatINR(total)}</td>
                      <td>{formatINR(paid)}</td>
                      <td>{formatINR(total - paid)}</td>
                      <td className="admin-progress-cell">
                        <span>{pct}%</span>
                        <ProgressBar percent={pct} />
                      </td>
                    </tr>
                  );
                })}
              </DataTable>
            </div>
          </div>
        )}

        {/* Tab 4: Finance & Payroll */}
        {activeTab === 'finance' && (
          <div className="admin-page">
            <div className="admin-grid-2">
              <div className="card">
                <div className="section-head">
                  <div className="admin-card-title-group">
                    <h2>Billed vs collected revenue</h2>
                    <small>Monthly trend (illustrative demo)</small>
                  </div>
                </div>
                <SimpleBarChart
                  data={financeTrend}
                  series={[
                    { key: 'billed', label: 'Billed', color: 'muted' },
                    { key: 'collected', label: 'Collected', color: 'green' },
                  ]}
                  formatValue={formatCompactINR}
                  ariaLabel="Monthly billed versus collected trend"
                />
              </div>

              <div className="card">
                <div className="section-head">
                  <div className="admin-card-title-group">
                    <h2>Department net payroll</h2>
                    <small>Monthly net salary commitment</small>
                  </div>
                </div>
                {departmentRollup.length ? (
                  <SimpleBarChart
                    data={departmentRollup.map((d) => ({
                      label: d.chartLabel || shortDeptLabel(d.department),
                      net: d.netPayroll,
                    }))}
                    series={[{ key: 'net', label: 'Net payroll', color: 'brand' }]}
                    formatValue={formatCompactINR}
                    ariaLabel="Department net payroll distribution"
                  />
                ) : (
                  <EmptyState title="No payroll data" description="Adjust filters to view report data." />
                )}
              </div>
            </div>

            <div className="card">
              <div className="section-head">
                <div className="admin-card-title-group">
                  <h2>Department payroll &amp; cost table</h2>
                  <small>Gross, statutory deductions, and net payroll commitment</small>
                </div>
              </div>
              {departmentRollup.length ? (
                <DataTable headers={['Department', 'Headcount', 'Gross payroll', 'Deductions', 'Net payroll']}>
                  {departmentRollup.map((d) => (
                    <tr key={d.department}>
                      <td>
                        <b>{d.department}</b>
                      </td>
                      <td>{d.headcount}</td>
                      <td>{formatINR(d.grossPayroll)}</td>
                      <td>{formatINR(d.deductions)}</td>
                      <td>
                        <b>{formatINR(d.netPayroll)}</b>
                      </td>
                    </tr>
                  ))}
                </DataTable>
              ) : (
                <EmptyState title="No matching departments" description="Try resetting filters." />
              )}
            </div>
          </div>
        )}
      </section>

      <p className="footer-note">
        Data source: Computed live from Admin workspace state (Demo mode) or Admin-only reporting APIs
        (API mode). Operating expenses and monthly revenue trends are illustrative seed figures.
      </p>
    </div>
  );
}
