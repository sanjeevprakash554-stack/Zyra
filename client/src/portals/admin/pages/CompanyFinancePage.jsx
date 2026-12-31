import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  Eye,
  IndianRupee,
  Printer,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { BRAND } from '../../../config/brand';
import { ENV } from '../../../config/env';
import { PAYROLL_STATUS_OPTIONS } from '../../../seed/admin.seed';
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
import EmployeeAvatar from '../components/EmployeeAvatar';
import ProjectFinanceModal from '../components/ProjectFinanceModal';
import PayrollDetailModal from '../components/PayrollDetailModal';
import { useAdminStore } from '../services/adminStore';

function getPayrollTone(status) {
  if (status === 'Paid') return 'green';
  if (status === 'Failed') return 'red';
  return 'orange';
}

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

export default function CompanyFinancePage() {
  const {
    dataMode,
    financeLoading,
    refreshPayrollFinance,
    projects,
    payments,
    payrollRows,
    payrollHistory,
    companyExpenses,
    financeAuditTrail,
    financeTrend,
    updatePayrollRecordStatus,
    updateAdminPaymentRecordStatus,
  } = useAdminStore();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('employeeCode');
  const [sortDir, setSortDir] = useState('asc');
  const [activeProjectId, setActiveProjectId] = useState(null);
  const [selectedPayroll, setSelectedPayroll] = useState(null);

  useEffect(() => {
    if (dataMode === 'api') {
      refreshPayrollFinance();
    }
  }, [dataMode, refreshPayrollFinance]);

  const financeSummary = useMemo(() => {
    const allMilestones = projects.flatMap((p) => p.m);
    const sumM = (fn) => allMilestones.filter(fn).reduce((a, m) => a + (m.amount || 0), 0);

    const contractValue = sumM(() => true);
    const received = sumM((m) => m.status === 'Paid');
    const pending = sumM((m) => m.status !== 'Paid');
    const overdue = sumM((m) => m.status === 'Overdue');
    const collectionPct = contractValue ? Math.round((received / contractValue) * 100) : 0;

    const grossPayroll = payrollRows.reduce((a, r) => a + (r.grossSalary || 0), 0);
    const totalDeductions = payrollRows.reduce((a, r) => a + (r.deductions || 0), 0);
    const netPayroll = payrollRows.reduce((a, r) => a + (r.netSalary || 0), 0);
    const paidPayrollCount = payrollRows.filter((r) => r.status === 'Paid').length;
    const pendingPayrollCount = payrollRows.filter((r) => r.status === 'Pending').length;
    const failedPayrollCount = payrollRows.filter((r) => r.status === 'Failed').length;

    const reimbursementsTotal = payments
      .filter((p) => p.type === 'Reimbursement')
      .reduce((a, p) => a + (p.amount || 0), 0);
    const operatingTotal = companyExpenses.reduce((a, e) => a + (e.amount || 0), 0);
    const paidOperating = companyExpenses
      .filter((e) => e.status === 'Paid')
      .reduce((a, e) => a + (e.amount || 0), 0);
    const paidOutflow =
      payrollRows.filter((r) => r.status === 'Paid').reduce((a, r) => a + (r.netSalary || 0), 0) +
      payments
        .filter((p) => p.type !== 'Salary' && p.status === 'Paid')
        .reduce((a, p) => a + (p.amount || 0), 0) +
      paidOperating;

    const totalExpenses = netPayroll + reimbursementsTotal + operatingTotal;
    const netCashFlow = received - paidOutflow;

    return {
      contractValue,
      received,
      pending,
      overdue,
      collectionPct,
      grossPayroll,
      totalDeductions,
      netPayroll,
      paidPayrollCount,
      pendingPayrollCount,
      failedPayrollCount,
      reimbursementsTotal,
      operatingTotal,
      paidOperating,
      paidOutflow,
      totalExpenses,
      netCashFlow,
    };
  }, [projects, payrollRows, payments, companyExpenses]);

  const departmentPayroll = useMemo(() => {
    const groups = payrollRows.reduce((acc, r) => {
      if (!acc[r.department]) {
        acc[r.department] = { name: r.department, count: 0, gross: 0, deductions: 0, net: 0 };
      }
      acc[r.department].count += 1;
      acc[r.department].gross += r.grossSalary || 0;
      acc[r.department].deductions += r.deductions || 0;
      acc[r.department].net += r.netSalary || 0;
      return acc;
    }, {});

    const totalNet = financeSummary.netPayroll || 1;
    return Object.values(groups)
      .map((d) => ({
        ...d,
        share: Math.round((d.net / totalNet) * 100),
        chartLabel: d.name.length > 10 ? `${d.name.slice(0, 9)}…` : d.name,
      }))
      .sort((a, b) => b.net - a.net);
  }, [payrollRows, financeSummary.netPayroll]);

  const departmentOptions = useMemo(() => {
    const unique = Array.from(new Set(payrollRows.map((r) => r.department).filter(Boolean))).sort();
    return [
      { value: 'all', label: 'All departments' },
      ...unique.map((d) => ({ value: d, label: d })),
    ];
  }, [payrollRows]);

  const filteredPayroll = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = payrollRows.filter((r) => {
      if (departmentFilter !== 'all' && r.department !== departmentFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return `${r.employeeCode} ${r.fullName} ${r.department} ${r.designation} ${r.status}`
        .toLowerCase()
        .includes(q);
    });

    const mult = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      const av = a[sortBy];
      const bv = b[sortBy];
      if (typeof av === 'number' && typeof bv === 'number') {
        return (av - bv) * mult;
      }
      return String(av ?? '').localeCompare(String(bv ?? ''), undefined, { numeric: true }) * mult;
    });
  }, [payrollRows, search, departmentFilter, statusFilter, sortBy, sortDir]);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return `${p.name} ${p.type} ${p.status} ${p.due}`.toLowerCase().includes(q);
    });
  }, [payments, search, statusFilter]);

  function toggleSort(column) {
    if (sortBy === column) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortDir('asc');
    }
  }

  function renderSortHeader(label, column) {
    const isActive = sortBy === column;
    return (
      <button
        type="button"
        className={`admin-sort-btn ${isActive ? 'active' : ''}`}
        onClick={() => toggleSort(column)}
      >
        <span>{label}</span>
        {isActive ? (
          sortDir === 'asc' ? (
            <ArrowUp size={12} />
          ) : (
            <ArrowDown size={12} />
          )
        ) : (
          <ArrowUpDown size={12} />
        )}
      </button>
    );
  }

  function handleTabChange(nextTab) {
    if (nextTab !== activeTab) {
      setSearch('');
      setDepartmentFilter('all');
      setStatusFilter('all');
      setActiveTab(nextTab);
    }
  }

  function resetFilters() {
    setSearch('');
    setDepartmentFilter('all');
    setStatusFilter('all');
  }

  async function handleRefresh() {
    if (dataMode === 'api') {
      const ok = await refreshPayrollFinance();
      if (ok) showToast('Payroll & finance synced with server');
    } else {
      showToast('Payroll & finance refreshed (demo data)');
    }
  }

  function handleExportCsv() {
    if (activeTab === 'audit') {
      const headers = ['Actor', 'Action', 'Target', 'Details', 'Timestamp'];
      const rows = financeAuditTrail.map((e) => [
        e.actor,
        e.action,
        e.target,
        e.detail || '',
        e.timestamp,
      ]);
      downloadCsv(
        [headers, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n'),
        `${BRAND.NAME.toLowerCase()}-finance-audit.csv`
      );
      showToast(`Exported ${financeAuditTrail.length} finance audit entries`);
      return;
    }

    if (activeTab === 'payments') {
      const headers = ['Employee', 'Type', 'Amount (INR)', 'Due Date', 'Status'];
      const rows = filteredPayments.map((p) => [p.name, p.type, p.amount, p.due, p.status]);
      downloadCsv(
        [headers, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n'),
        `${BRAND.NAME.toLowerCase()}-payments.csv`
      );
      showToast(`Exported ${filteredPayments.length} payment records`);
      return;
    }

    const headers = [
      'Employee ID',
      'Employee',
      'Department',
      'Payable Days',
      'Base Salary',
      'Prorated Basic',
      'Allowances',
      'Gross Salary',
      'Deductions',
      'Net Salary',
      'Status',
      'Remark',
    ];
    const rows = filteredPayroll.map((r) => [
      r.employeeCode,
      r.fullName,
      r.department,
      r.payableDays,
      r.baseSalary,
      r.proratedBasic,
      r.allowances,
      r.grossSalary,
      r.deductions,
      r.netSalary,
      r.status,
      r.note || '',
    ]);
    downloadCsv(
      [headers, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n'),
      `${BRAND.NAME.toLowerCase()}-payroll-2026-12.csv`
    );
    showToast(`Exported ${filteredPayroll.length} payroll records`);
  }

  function downloadHistoryRow(h) {
    const headers = ['Month', 'Employees', 'Gross Total', 'Deductions Total', 'Net Total', 'Paid', 'Pending', 'Failed', 'Status'];
    const row = [h.month, h.employees, h.grossTotal, h.deductionsTotal, h.netTotal, h.paidCount, h.pendingCount, h.failedCount, h.status];
    downloadCsv(
      [headers, row].map((r) => r.map(csvEscape).join(',')).join('\n'),
      `${BRAND.NAME.toLowerCase()}-payroll-${h.id}.csv`
    );
    showToast(`Downloaded ${h.month} payroll report`);
  }

  return (
    <div className="admin-page">
      <AdminPageHeader
        title="Payroll & finance"
        subtitle={`Executive revenue, cash-flow, and payroll breakdown (${ENV.WORKING_DAYS_PER_MONTH}-day cycle · Admin/MD only)`}
        badge={dataMode === 'api' ? 'Live API' : 'Demo mode'}
        badgeTone={dataMode === 'api' ? 'green' : 'blue'}
        actions={
          <>
            <button
              type="button"
              className="btn secondary"
              onClick={handleRefresh}
              disabled={financeLoading}
            >
              <RefreshCw size={15} className={financeLoading ? 'admin-spin' : ''} />
              Refresh
            </button>
            <button type="button" className="btn secondary" onClick={() => window.print()}>
              <Printer size={15} />
              Print
            </button>
            <button
              type="button"
              className="btn"
              onClick={handleExportCsv}
              disabled={activeTab === 'audit' && !financeAuditTrail.length}
            >
              <Download size={15} />
              {activeTab === 'payments'
                ? 'Export payments CSV'
                : activeTab === 'audit'
                  ? 'Export audit CSV'
                  : 'Export payroll CSV'}
            </button>
          </>
        }
      />

      {/* Primary KPI Row */}
      <section className="admin-kpi-grid" aria-label="Payroll and finance summary KPIs">
        <div className="admin-kpi-card tone-green">
          <StatCard
            label="Contract value received"
            value={formatINR(financeSummary.received)}
            note={`${financeSummary.collectionPct}% of ${formatINR(financeSummary.contractValue)} contracted`}
            icon={<IndianRupee size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-orange">
          <StatCard
            label="Outstanding receivables"
            value={formatINR(financeSummary.pending)}
            note={`Overdue: ${formatINR(financeSummary.overdue)}`}
            icon={<Wallet size={17} />}
          />
        </div>
        <div className="admin-kpi-card">
          <StatCard
            label="Monthly net payroll"
            value={formatINR(financeSummary.netPayroll)}
            note={`${financeSummary.paidPayrollCount} paid · ${financeSummary.pendingPayrollCount} pending · ${financeSummary.failedPayrollCount} failed`}
            icon={<TrendingUp size={17} />}
          />
        </div>
        <div className={`admin-kpi-card ${financeSummary.netCashFlow >= 0 ? 'tone-green' : 'tone-red'}`}>
          <StatCard
            label="Net cash flow"
            value={formatINR(financeSummary.netCashFlow)}
            note={`Paid outflow: ${formatINR(financeSummary.paidOutflow)}`}
            icon={<IndianRupee size={17} />}
          />
        </div>
      </section>

      {/* Main Tabbed Workspace */}
      <section className="card">
        <div className="admin-tabs" role="tablist" aria-label="Payroll and finance views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'overview'}
            className={`admin-tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => handleTabChange('overview')}
          >
            Finance overview
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'payroll'}
            className={`admin-tab-btn ${activeTab === 'payroll' ? 'active' : ''}`}
            onClick={() => handleTabChange('payroll')}
          >
            Payroll breakdown ({payrollRows.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'analytics'}
            className={`admin-tab-btn ${activeTab === 'analytics' ? 'active' : ''}`}
            onClick={() => handleTabChange('analytics')}
          >
            Analytics &amp; history
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'payments'}
            className={`admin-tab-btn ${activeTab === 'payments' ? 'active' : ''}`}
            onClick={() => handleTabChange('payments')}
          >
            Payments &amp; expenses ({payments.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'audit'}
            className={`admin-tab-btn ${activeTab === 'audit' ? 'active' : ''}`}
            onClick={() => handleTabChange('audit')}
          >
            Audit log ({financeAuditTrail.length})
          </button>
        </div>

        {/* Tab 1: Finance Overview (preserves original Company Finance view + cashflow) */}
        {activeTab === 'overview' && (
          <div className="admin-page">
            <div className="admin-grid-2-asym">
              <div className="card">
                <div className="section-head">
                  <div className="admin-card-title-group">
                    <h2>Cash-flow trend</h2>
                    <small>Monthly billed vs collected revenue (illustrative demo)</small>
                  </div>
                </div>
                <SimpleBarChart
                  data={financeTrend}
                  series={[
                    { key: 'billed', label: 'Billed', color: 'muted' },
                    { key: 'collected', label: 'Collected', color: 'green' },
                  ]}
                  formatValue={formatCompactINR}
                  ariaLabel="Monthly billed versus collected cash flow"
                />
              </div>

              <div className="card">
                <div className="section-head">
                  <div className="admin-card-title-group">
                    <h2>Income &amp; expense summary</h2>
                    <small>December 2026 operating snapshot</small>
                  </div>
                </div>
                <div className="admin-detail-row">
                  <span>Contract value (all projects)</span>
                  <b>{formatINR(financeSummary.contractValue)}</b>
                </div>
                <div className="admin-detail-row">
                  <span>Revenue received (income)</span>
                  <b style={{ color: 'var(--green-ink)' }}>{formatINR(financeSummary.received)}</b>
                </div>
                <div className="admin-detail-row">
                  <span>Monthly net payroll (liability)</span>
                  <b>{formatINR(financeSummary.netPayroll)}</b>
                </div>
                <div className="admin-detail-row">
                  <span>Reimbursements listed</span>
                  <b>{formatINR(financeSummary.reimbursementsTotal)}</b>
                </div>
                <div className="admin-detail-row">
                  <span>Operating expenses</span>
                  <b>{formatINR(financeSummary.operatingTotal)}</b>
                </div>
                <div className="admin-detail-row">
                  <span>Total monthly expenses</span>
                  <b style={{ color: 'var(--orange-ink)' }}>{formatINR(financeSummary.totalExpenses)}</b>
                </div>
                <div className="admin-detail-row">
                  <span>Net cash flow (received − paid outflow)</span>
                  <b style={{ color: financeSummary.netCashFlow >= 0 ? 'var(--green-ink)' : 'var(--red-ink)' }}>
                    {formatINR(financeSummary.netCashFlow)}
                  </b>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="section-head">
                <div className="admin-card-title-group">
                  <h2>Projects &amp; payment milestones</h2>
                  <small>Click any project to update milestone stages or attach agreements</small>
                </div>
                <Pill tone="blue">{projects.length} projects</Pill>
              </div>
              <DataTable headers={['Project', 'Document', 'Contract value', 'Received', 'Pending', 'Progress', 'Status']}>
                {projects.map((p) => {
                  const total = p.m.reduce((a, m) => a + m.amount, 0);
                  const rec = p.m.filter((m) => m.status === 'Paid').reduce((a, m) => a + m.amount, 0);
                  const hasOverdue = p.m.some((m) => m.status === 'Overdue');
                  const pct = total ? Math.round((rec / total) * 100) : 0;
                  return (
                    <tr
                      key={p.id}
                      className="clickable-row"
                      onClick={() => setActiveProjectId(p.id)}
                    >
                      <td>
                        <b>{p.n}</b>
                      </td>
                      <td className="muted">{p.doc}</td>
                      <td>{formatINR(total)}</td>
                      <td>{formatINR(rec)}</td>
                      <td>{formatINR(total - rec)}</td>
                      <td className="admin-progress-cell">
                        <span>{pct}%</span>
                        <ProgressBar percent={pct} />
                      </td>
                      <td>
                        <Pill tone={pct === 100 ? 'green' : hasOverdue ? 'red' : 'orange'}>
                          {pct === 100 ? 'Settled' : hasOverdue ? 'Overdue' : 'In progress'}
                        </Pill>
                      </td>
                    </tr>
                  );
                })}
              </DataTable>
            </div>
          </div>
        )}

        {/* Tab 2: Employee Payroll Breakdown */}
        {activeTab === 'payroll' && (
          <div>
            <div className="admin-summary-strip" style={{ marginTop: 0, marginBottom: 14 }}>
              <div className="admin-summary-box">
                <span>Total Gross Payroll</span>
                <b>{formatINR(financeSummary.grossPayroll)}</b>
              </div>
              <div className="admin-summary-box">
                <span>Total Deductions</span>
                <b className="orange">{formatINR(financeSummary.totalDeductions)}</b>
              </div>
              <div className="admin-summary-box">
                <span>Total Net Payroll</span>
                <b className="green">{formatINR(financeSummary.netPayroll)}</b>
              </div>
              <div className="admin-summary-box">
                <span>Status Split</span>
                <b>
                  {financeSummary.paidPayrollCount}P / {financeSummary.pendingPayrollCount}Pen /{' '}
                  {financeSummary.failedPayrollCount}F
                </b>
              </div>
            </div>

            <FilterBar
              searchValue={search}
              onSearchChange={setSearch}
              searchPlaceholder="Search employee, ID, department…"
              filters={[
                {
                  key: 'department',
                  label: 'Filter by department',
                  value: departmentFilter,
                  onChange: setDepartmentFilter,
                  options: departmentOptions,
                },
                {
                  key: 'status',
                  label: 'Filter by payroll status',
                  value: statusFilter,
                  onChange: setStatusFilter,
                  options: [
                    { value: 'all', label: 'All statuses' },
                    ...PAYROLL_STATUS_OPTIONS.map((s) => ({ value: s, label: s })),
                  ],
                },
              ]}
              onReset={resetFilters}
            />

            {filteredPayroll.length ? (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      {[
                        { key: 'employeeCode', label: 'Emp ID', sortable: true },
                        { key: 'fullName', label: 'Employee', sortable: true },
                        { key: 'department', label: 'Department', sortable: true },
                        { key: 'payableDays', label: 'Payable', sortable: true },
                        { key: 'proratedBasic', label: 'Basic', sortable: true },
                        { key: 'allowances', label: 'Allowances', sortable: true },
                        { key: 'grossSalary', label: 'Gross', sortable: true },
                        { key: 'deductions', label: 'Deductions', sortable: true },
                        { key: 'netSalary', label: 'Net salary', sortable: true },
                        { key: 'status', label: 'Status', sortable: true },
                        { key: 'actions', label: 'Action', sortable: false },
                      ].map((col) => (
                        <th
                          key={col.key}
                          aria-sort={
                            col.sortable
                              ? sortBy === col.key
                                ? sortDir === 'asc'
                                  ? 'ascending'
                                  : 'descending'
                                : 'none'
                              : undefined
                          }
                        >
                          {col.sortable ? renderSortHeader(col.label, col.key) : col.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPayroll.map((row) => (
                      <tr
                        key={row.id}
                        className="clickable-row"
                        onClick={() => setSelectedPayroll(row)}
                      >
                        <td>
                          <span className="admin-emp-code">{row.employeeCode}</span>
                        </td>
                        <td>
                          <div className="person">
                            <EmployeeAvatar name={row.fullName} src={row.avatarUrl} size="sm" />
                            <div>
                              <b>{row.fullName}</b>
                              <span className="admin-emp-sub">{row.designation}</span>
                            </div>
                          </div>
                        </td>
                        <td>{row.department}</td>
                        <td>{row.payableDays}</td>
                        <td>{formatINR(row.proratedBasic)}</td>
                        <td>{formatINR(row.allowances)}</td>
                        <td>{formatINR(row.grossSalary)}</td>
                        <td>{formatINR(row.deductions)}</td>
                        <td>
                          <b>{formatINR(row.netSalary)}</b>
                        </td>
                        <td>
                          <Pill tone={getPayrollTone(row.status)}>{row.status}</Pill>
                        </td>
                        <td onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            className="btn small soft"
                            onClick={() => setSelectedPayroll(row)}
                          >
                            <Eye size={13} />
                            Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                title="No matching payroll records"
                description="Try clearing the search or filter selections."
                action={
                  <button type="button" className="btn secondary small" onClick={resetFilters}>
                    Clear filters
                  </button>
                }
              />
            )}
          </div>
        )}

        {/* Tab 3: Department Analytics & Historical Payroll */}
        {activeTab === 'analytics' && (
          <div className="admin-page">
            <div className="admin-grid-2-asym">
              <div className="card">
                <div className="section-head">
                  <div className="admin-card-title-group">
                    <h2>Department-wise payroll</h2>
                    <small>Monthly net salary commitment by department</small>
                  </div>
                </div>
                <SimpleBarChart
                  data={departmentPayroll.map((d) => ({ label: d.chartLabel, net: d.net }))}
                  series={[{ key: 'net', label: 'Net payroll', color: 'brand' }]}
                  formatValue={formatCompactINR}
                  ariaLabel="Department wise net payroll bar chart"
                />
              </div>

              <div className="card">
                <div className="section-head">
                  <div className="admin-card-title-group">
                    <h2>Department breakdown</h2>
                    <small>Gross, deductions, and share of payroll</small>
                  </div>
                </div>
                <DataTable headers={['Department', 'Staff', 'Net payroll', 'Share']}>
                  {departmentPayroll.map((d) => (
                    <tr key={d.name}>
                      <td>
                        <b>{d.name}</b>
                      </td>
                      <td>{d.count}</td>
                      <td>{formatINR(d.net)}</td>
                      <td className="admin-progress-cell">
                        <span>{d.share}%</span>
                        <ProgressBar percent={d.share} />
                      </td>
                    </tr>
                  ))}
                </DataTable>
              </div>
            </div>

            <div className="card">
              <div className="section-head">
                <div className="admin-card-title-group">
                  <h2>Payroll history</h2>
                  <small>Downloadable monthly payroll summary reports</small>
                </div>
              </div>
              <DataTable headers={['Month', 'Employees', 'Gross', 'Deductions', 'Net payroll', 'Status', 'Report']}>
                {payrollHistory.map((h) => (
                  <tr key={h.id}>
                    <td>
                      <b>{h.month}</b>
                    </td>
                    <td>{h.employees}</td>
                    <td>{formatINR(h.grossTotal)}</td>
                    <td>{formatINR(h.deductionsTotal)}</td>
                    <td>
                      <b>{formatINR(h.netTotal)}</b>
                    </td>
                    <td>
                      <Pill tone={getPayrollTone(h.status)}>{h.status}</Pill>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn small secondary"
                        onClick={() => downloadHistoryRow(h)}
                      >
                        <Download size={13} />
                        CSV
                      </button>
                    </td>
                  </tr>
                ))}
              </DataTable>
            </div>
          </div>
        )}

        {/* Tab 4: Payments & Operating Expenses */}
        {activeTab === 'payments' && (
          <div className="admin-page">
            <div className="card">
              <div className="section-head">
                <div className="admin-card-title-group">
                  <h2>Payments &amp; reimbursements</h2>
                  <small>Track and update salary and reimbursement payouts</small>
                </div>
              </div>

              <FilterBar
                searchValue={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search employee, type, due date…"
                filters={[
                  {
                    key: 'status',
                    label: 'Filter by status',
                    value: statusFilter,
                    onChange: setStatusFilter,
                    options: [
                      { value: 'all', label: 'All statuses' },
                      ...PAYROLL_STATUS_OPTIONS.map((s) => ({ value: s, label: s })),
                    ],
                  },
                ]}
                onReset={resetFilters}
              />

              {filteredPayments.length ? (
                <DataTable headers={['Employee', 'Type', 'Amount', 'Due date', 'Status', 'Action']}>
                  {filteredPayments.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <b>{p.name}</b>
                      </td>
                      <td>{p.type}</td>
                      <td>{formatINR(p.amount)}</td>
                      <td>{p.due}</td>
                      <td>
                        <Pill tone={getPayrollTone(p.status)}>{p.status}</Pill>
                      </td>
                      <td>
                        <div className="admin-icon-actions">
                          {p.status !== 'Paid' && (
                            <button
                              type="button"
                              className="btn small soft"
                              onClick={() => updateAdminPaymentRecordStatus(p.id, 'Paid')}
                            >
                              Mark paid
                            </button>
                          )}
                          {p.status === 'Pending' && (
                            <button
                              type="button"
                              className="btn small secondary"
                              onClick={() => updateAdminPaymentRecordStatus(p.id, 'Failed')}
                            >
                              Mark failed
                            </button>
                          )}
                          {p.status === 'Failed' && (
                            <button
                              type="button"
                              className="btn small secondary"
                              onClick={() => updateAdminPaymentRecordStatus(p.id, 'Pending')}
                            >
                              Retry
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </DataTable>
              ) : (
                <EmptyState
                  title="No matching payments"
                  description="Adjust your search or status filter."
                />
              )}
            </div>

            <div className="card">
              <div className="section-head">
                <div className="admin-card-title-group">
                  <h2>Operating expenses</h2>
                  <small>Non-payroll company expenses (illustrative demo)</small>
                </div>
                <Pill tone="orange">Total: {formatINR(financeSummary.operatingTotal)}</Pill>
              </div>
              <DataTable headers={['Expense', 'Category', 'Vendor', 'Date', 'Amount', 'Status']}>
                {companyExpenses.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <b>{e.title}</b>
                    </td>
                    <td>
                      <Pill tone="blue">{e.category}</Pill>
                    </td>
                    <td className="muted">{e.vendor}</td>
                    <td>{e.date}</td>
                    <td>{formatINR(e.amount)}</td>
                    <td>
                      <Pill tone={getPayrollTone(e.status)}>{e.status}</Pill>
                    </td>
                  </tr>
                ))}
              </DataTable>
            </div>
          </div>
        )}

        {/* Tab 5: Finance Audit Log */}
        {activeTab === 'audit' && (
          <div>
            {financeAuditTrail.length ? (
              <DataTable headers={['Actor', 'Action', 'Target', 'Details', 'Timestamp']}>
                {financeAuditTrail.map((entry) => (
                  <tr key={entry.id}>
                    <td>
                      <b>{entry.actor}</b>
                    </td>
                    <td>
                      <Pill tone="blue">{entry.action}</Pill>
                    </td>
                    <td>{entry.target}</td>
                    <td className="muted">{entry.detail || '—'}</td>
                    <td>{entry.timestamp}</td>
                  </tr>
                ))}
              </DataTable>
            ) : (
              <EmptyState
                icon={<ShieldCheck size={20} />}
                title="No finance audit entries yet"
                description="Updating milestones, attaching agreements, or changing payroll/payment statuses records entries here."
              />
            )}
          </div>
        )}
      </section>

      <p className="footer-note">
        Security note: Payroll figures and finance records are strictly restricted to Admin/MD role
        routes and API endpoints. Allowances (20%) and statutory deductions (12% PF + ₹200 PT) are
        illustrative calculations; verify with payroll policy before disbursement.
      </p>

      {activeProjectId && (
        <ProjectFinanceModal
          projectId={activeProjectId}
          onClose={() => setActiveProjectId(null)}
        />
      )}

      {selectedPayroll && (
        <PayrollDetailModal
          record={selectedPayroll}
          onUpdateStatus={updatePayrollRecordStatus}
          onClose={() => setSelectedPayroll(null)}
        />
      )}
    </div>
  );
}
