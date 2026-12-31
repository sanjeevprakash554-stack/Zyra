import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileCheck,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { BRAND } from '../../../config/brand';
import { LEAVE_STATUS_OPTIONS, LEAVE_TYPE_OPTIONS } from '../../../seed/admin.seed';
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
import LeaveReviewModal from '../components/LeaveReviewModal';
import { useAdminStore } from '../services/adminStore';

function getStatusTone(status) {
  if (status === 'Approved') return 'green';
  if (status === 'Rejected') return 'red';
  return 'orange';
}

function csvEscape(val) {
  const s = String(val ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

export default function AdminLeavePage() {
  const {
    dataMode,
    adminLeaves,
    leaveBalances,
    leaveAuditTrail,
    leavesLoading,
    refreshLeaves,
    reviewLeaveRequest,
  } = useAdminStore();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('requests');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [sortBy, setSortBy] = useState('status');
  const [sortDir, setSortDir] = useState('asc');
  const [reviewState, setReviewState] = useState(null); // { leave, action }

  useEffect(() => {
    if (dataMode === 'api') {
      refreshLeaves();
    }
  }, [dataMode, refreshLeaves]);

  const departmentOptions = useMemo(() => {
    const unique = Array.from(
      new Set([
        ...adminLeaves.map((l) => l.department),
        ...leaveBalances.map((b) => b.department),
      ].filter(Boolean))
    ).sort();
    return [
      { value: 'all', label: 'All departments' },
      ...unique.map((d) => ({ value: d, label: d })),
    ];
  }, [adminLeaves, leaveBalances]);

  const summary = useMemo(() => {
    const total = adminLeaves.length;
    const pending = adminLeaves.filter((l) => l.status === 'Pending');
    const approved = adminLeaves.filter((l) => l.status === 'Approved');
    const rejected = adminLeaves.filter((l) => l.status === 'Rejected');

    const deptMap = {};
    leaveBalances.forEach((b) => {
      if (!deptMap[b.department]) {
        deptMap[b.department] = { label: b.department, used: 0, pending: 0 };
      }
      deptMap[b.department].used += b.used || 0;
      deptMap[b.department].pending += b.pendingDays || 0;
    });

    const deptChartData = Object.values(deptMap).map((d) => ({
      label: d.label.length > 10 ? `${d.label.slice(0, 9)}…` : d.label,
      fullLabel: d.label,
      used: d.used,
      pending: d.pending,
    }));

    return {
      total,
      pendingCount: pending.length,
      pendingDays: pending.reduce((a, l) => a + (Number(l.days) || 0), 0),
      approvedCount: approved.length,
      approvedDays: approved.reduce((a, l) => a + (Number(l.days) || 0), 0),
      rejectedCount: rejected.length,
      rejectedDays: rejected.reduce((a, l) => a + (Number(l.days) || 0), 0),
      deptChartData,
    };
  }, [adminLeaves, leaveBalances]);

  const balanceByEmployee = useMemo(() => {
    const map = new Map();
    leaveBalances.forEach((b) => {
      map.set(b.fullName.toLowerCase(), b);
    });
    return map;
  }, [leaveBalances]);

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = adminLeaves.filter((l) => {
      if (activeTab === 'history' && l.status === 'Pending') return false;
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      if (departmentFilter !== 'all' && l.department !== departmentFilter) return false;
      if (typeFilter !== 'all' && l.leaveType !== typeFilter) return false;
      if (!q) return true;
      return `${l.employeeCode} ${l.employeeName} ${l.name} ${l.department} ${l.leaveType} ${l.reason} ${l.dates} ${l.status}`
        .toLowerCase()
        .includes(q);
    });

    const statusPriority = { Pending: 0, Approved: 1, Rejected: 2 };
    const mult = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortBy === 'status') {
        return ((statusPriority[a.status] ?? 9) - (statusPriority[b.status] ?? 9)) * mult;
      }
      const av = a[sortBy];
      const bv = b[sortBy];
      if (typeof av === 'number' && typeof bv === 'number') {
        return (av - bv) * mult;
      }
      return String(av ?? '').localeCompare(String(bv ?? ''), undefined, { numeric: true }) * mult;
    });
  }, [adminLeaves, activeTab, search, statusFilter, departmentFilter, typeFilter, sortBy, sortDir]);

  const filteredBalances = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leaveBalances.filter((b) => {
      if (departmentFilter !== 'all' && b.department !== departmentFilter) return false;
      if (!q) return true;
      return `${b.employeeCode} ${b.fullName} ${b.department} ${b.designation}`
        .toLowerCase()
        .includes(q);
    });
  }, [leaveBalances, search, departmentFilter]);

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

  function resetFilters() {
    setSearch('');
    setStatusFilter('all');
    setDepartmentFilter('all');
    setTypeFilter('all');
  }

  async function handleRefresh() {
    if (dataMode === 'api') {
      const ok = await refreshLeaves();
      if (ok) showToast('Leave records refreshed from server');
    } else {
      showToast('Leave records refreshed (demo data)');
    }
  }

  function handleExportCsv() {
    if (activeTab === 'balances') {
      const headers = ['Employee ID', 'Employee', 'Department', 'Quota', 'Used', 'Pending', 'Remaining', 'Utilization %'];
      const rows = filteredBalances.map((b) => [
        b.employeeCode,
        b.fullName,
        b.department,
        b.quota,
        b.used,
        b.pendingDays,
        b.remaining,
        b.utilizationPct,
      ]);
      const csv = [headers, ...rows].map((row) => row.map(csvEscape).join(',')).join('\n');
      downloadCsv(csv, `${BRAND.NAME.toLowerCase()}-leave-balances.csv`);
      showToast(`Exported ${filteredBalances.length} leave balances`);
      return;
    }

    const headers = ['Employee ID', 'Employee', 'Department', 'Type', 'Dates', 'Days', 'Reason', 'Status', 'Reviewed By', 'Reviewed At', 'Remark'];
    const rows = filteredRequests.map((l) => [
      l.employeeCode,
      l.employeeName || l.name,
      l.department,
      l.leaveType,
      l.dates,
      l.days,
      l.reason,
      l.status,
      l.reviewedBy || '',
      l.reviewedAt || '',
      l.remark || '',
    ]);
    const csv = [headers, ...rows].map((row) => row.map(csvEscape).join(',')).join('\n');
    const fileSuffix = activeTab === 'history' ? 'leave-history' : 'leave-requests';
    downloadCsv(csv, `${BRAND.NAME.toLowerCase()}-${fileSuffix}.csv`);
    showToast(`Exported ${filteredRequests.length} leave records`);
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

  function openEmployeeHistory(empName) {
    setSearch(empName);
    setStatusFilter('all');
    setDepartmentFilter('all');
    setTypeFilter('all');
    setActiveTab('history');
  }

  return (
    <div className="admin-page">
      <AdminPageHeader
        title="Leave monitoring"
        subtitle="Review employee leave requests, track balances, and audit approval decisions"
        badge={dataMode === 'api' ? 'Live API' : 'Demo mode'}
        badgeTone={dataMode === 'api' ? 'green' : 'blue'}
        actions={
          <>
            <button
              type="button"
              className="btn secondary"
              onClick={handleRefresh}
              disabled={leavesLoading}
            >
              <RefreshCw size={15} className={leavesLoading ? 'admin-spin' : ''} />
              Refresh
            </button>
            <button type="button" className="btn" onClick={handleExportCsv}>
              <Download size={15} />
              Export CSV
            </button>
          </>
        }
      />

      {/* KPI Row */}
      <section className="admin-kpi-grid" aria-label="Leave summary metrics">
        <div className="admin-kpi-card">
          <StatCard
            label="Total requests"
            value={summary.total}
            note={`${leaveBalances.length} employees tracked`}
            icon={<FileCheck size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-orange">
          <StatCard
            label="Pending review"
            value={summary.pendingCount}
            note={`${summary.pendingDays} day(s) awaiting action`}
            icon={<Clock size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-green">
          <StatCard
            label="Approved"
            value={summary.approvedCount}
            note={`${summary.approvedDays} day(s) granted`}
            icon={<CheckCircle2 size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-red">
          <StatCard
            label="Rejected"
            value={summary.rejectedCount}
            note={`${summary.rejectedDays} day(s) declined`}
            icon={<XCircle size={17} />}
          />
        </div>
      </section>

      {/* Department Leave Analytics & Audit Trail */}
      <section className="admin-grid-2-asym">
        <div className="card">
          <div className="section-head">
            <div className="admin-card-title-group">
              <h2>Department leave analytics</h2>
              <small>Used vs pending leave days across departments</small>
            </div>
            <Pill tone="blue">FY 2026</Pill>
          </div>
          {summary.deptChartData.length ? (
            <SimpleBarChart
              data={summary.deptChartData}
              series={[
                { key: 'used', label: 'Used days', color: 'brand' },
                { key: 'pending', label: 'Pending days', color: 'orange' },
              ]}
              formatValue={(v) => `${v}d`}
              ariaLabel="Department wise used and pending leave days"
            />
          ) : (
            <EmptyState
              title="No leave data"
              description="Department leave analytics will appear once employees exist."
            />
          )}
        </div>

        <div className="card">
          <div className="section-head">
            <div className="admin-card-title-group">
              <h2>Recent review audit log</h2>
              <small>Admin approval &amp; rejection trail</small>
            </div>
            <Pill tone="blue">{leaveAuditTrail.length} logged</Pill>
          </div>
          {leaveAuditTrail.length ? (
            leaveAuditTrail.slice(0, 4).map((entry) => (
              <div className="admin-list-item" key={entry.id}>
                <div className="admin-list-main">
                  <b>
                    {entry.actor} {entry.action.toLowerCase()} {entry.target}
                  </b>
                  <small>
                    {entry.timestamp}
                    {entry.remark ? ` · "${entry.remark}"` : ''}
                  </small>
                </div>
                <Pill tone={getStatusTone(entry.action)}>{entry.action}</Pill>
              </div>
            ))
          ) : (
            <EmptyState
              icon={<ShieldCheck size={20} />}
              title="No review actions yet"
              description="Approving or rejecting a leave request logs the decision and remark here."
            />
          )}
        </div>
      </section>

      {/* Main Tabbed Leave Workspace */}
      <section className="card">
        <div className="admin-tabs" role="tablist" aria-label="Leave monitoring views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'requests'}
            className={`admin-tab-btn ${activeTab === 'requests' ? 'active' : ''}`}
            onClick={() => setActiveTab('requests')}
          >
            All requests ({adminLeaves.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'balances'}
            className={`admin-tab-btn ${activeTab === 'balances' ? 'active' : ''}`}
            onClick={() => setActiveTab('balances')}
          >
            Employee balances ({leaveBalances.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'history'}
            className={`admin-tab-btn ${activeTab === 'history' ? 'active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            Reviewed history ({summary.approvedCount + summary.rejectedCount})
          </button>
        </div>

        <FilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search employee, department, reason…"
          filters={[
            {
              key: 'department',
              label: 'Filter by department',
              value: departmentFilter,
              onChange: setDepartmentFilter,
              options: departmentOptions,
            },
            ...(activeTab !== 'balances'
              ? [
                  {
                    key: 'type',
                    label: 'Filter by leave type',
                    value: typeFilter,
                    onChange: setTypeFilter,
                    options: [
                      { value: 'all', label: 'All leave types' },
                      ...LEAVE_TYPE_OPTIONS.map((t) => ({ value: t, label: t })),
                    ],
                  },
                  {
                    key: 'status',
                    label: 'Filter by status',
                    value: statusFilter,
                    onChange: setStatusFilter,
                    options: [
                      { value: 'all', label: 'All statuses' },
                      ...LEAVE_STATUS_OPTIONS.map((s) => ({ value: s, label: s })),
                    ],
                  },
                ]
              : []),
          ]}
          onReset={resetFilters}
        />

        {activeTab === 'balances' ? (
          filteredBalances.length ? (
            <DataTable
              headers={[
                'Emp ID',
                'Employee',
                'Department',
                'Annual quota',
                'Used',
                'Pending',
                'Remaining',
                'Utilization',
                'History',
              ]}
            >
              {filteredBalances.map((b) => (
                <tr key={b.id}>
                  <td>
                    <span className="admin-emp-code">{b.employeeCode}</span>
                  </td>
                  <td>
                    <div className="person">
                      <EmployeeAvatar name={b.fullName} src={b.avatarUrl} size="sm" />
                      <div>
                        <b>{b.fullName}</b>
                        <span className="admin-emp-sub">{b.designation}</span>
                      </div>
                    </div>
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
                  <td>
                    <button
                      type="button"
                      className="btn small secondary"
                      onClick={() => openEmployeeHistory(b.fullName)}
                    >
                      View history
                    </button>
                  </td>
                </tr>
              ))}
            </DataTable>
          ) : (
            <EmptyState
              title="No matching employees"
              description="Try clearing the search or department filter."
            />
          )
        ) : filteredRequests.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  {[
                    { key: 'employeeName', label: 'Employee', sortable: true },
                    { key: 'department', label: 'Department', sortable: true },
                    { key: 'leaveType', label: 'Type', sortable: true },
                    { key: 'dates', label: 'Leave dates', sortable: false },
                    { key: 'days', label: 'Days', sortable: true },
                    { key: 'reason', label: 'Reason', sortable: false },
                    { key: 'status', label: 'Status', sortable: true },
                    { key: 'reviewedBy', label: 'Reviewer', sortable: false },
                    { key: 'actions', label: 'Actions', sortable: false },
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
                {filteredRequests.map((leave) => (
                  <tr key={leave.id}>
                    <td>
                      <div className="person">
                        <EmployeeAvatar
                          name={leave.employeeName || leave.name}
                          src={leave.avatarUrl}
                          size="sm"
                        />
                        <div>
                          <b>{leave.employeeName || leave.name}</b>
                          <span className="admin-emp-sub">{leave.employeeCode}</span>
                        </div>
                      </div>
                    </td>
                    <td>{leave.department}</td>
                    <td>
                      <Pill tone="blue">{leave.leaveType}</Pill>
                    </td>
                    <td>{leave.dates}</td>
                    <td>
                      <b>{leave.days}</b>
                    </td>
                    <td>{leave.reason}</td>
                    <td>
                      <Pill tone={getStatusTone(leave.status)}>{leave.status}</Pill>
                    </td>
                    <td>
                      {leave.reviewedBy ? (
                        <span className="admin-att-time">
                          {leave.reviewedBy}
                          {leave.reviewedAt && <small>{leave.reviewedAt}</small>}
                          {leave.remark && <small>&ldquo;{leave.remark}&rdquo;</small>}
                        </span>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td>
                      <div className="admin-icon-actions">
                        {leave.status === 'Pending' ? (
                          <>
                            <button
                              type="button"
                              className="btn small soft"
                              onClick={() => setReviewState({ leave, action: 'Approved' })}
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              className="btn small secondary"
                              onClick={() => setReviewState({ leave, action: 'Rejected' })}
                            >
                              Reject
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="admin-icon-btn"
                            title="View decision details"
                            aria-label={`View leave details for ${leave.employeeName || leave.name}`}
                            onClick={() => setReviewState({ leave, action: leave.status })}
                          >
                            <Eye size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={<FileCheck size={20} />}
            title={
              activeTab === 'history'
                ? 'No reviewed leave history yet'
                : 'No matching leave requests'
            }
            description={
              activeTab === 'history'
                ? 'Approved and rejected leave requests will appear here once reviewed.'
                : 'Try adjusting your search or filter selections.'
            }
            action={
              (search || statusFilter !== 'all' || departmentFilter !== 'all' || typeFilter !== 'all') && (
                <button type="button" className="btn secondary small" onClick={resetFilters}>
                  Clear filters
                </button>
              )
            }
          />
        )}
      </section>

      <p className="footer-note">
        Note: Leave approvals sync directly with WorkspaceContext so HR, Employee, and Admin Overview
        views stay aligned. Annual quota defaults (26 days) are illustrative until a policy model is
        added to the database.
      </p>

      {reviewState && (
        <LeaveReviewModal
          leave={reviewState.leave}
          balance={balanceByEmployee.get(
            String(reviewState.leave.employeeName || reviewState.leave.name).toLowerCase()
          )}
          initialAction={reviewState.action}
          onConfirm={reviewLeaveRequest}
          onClose={() => setReviewState(null)}
        />
      )}
    </div>
  );
}
