import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Clock,
  Download,
  Eye,
  RefreshCw,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import { BRAND } from '../../../config/brand';
import { ENV } from '../../../config/env';
import {
  ATTENDANCE_MONTH_OPTIONS,
  ATTENDANCE_STATUS_OPTIONS,
  buildAdminAttendanceRecords,
} from '../../../seed/admin.seed';
import { useToast } from '../../../context/ToastContext';
import StatCard from '../../../components/ui/StatCard';
import Pill from '../../../components/ui/Pill';
import ProgressBar from '../../../components/ui/ProgressBar';
import AdminPageHeader from '../components/AdminPageHeader';
import FilterBar from '../components/FilterBar';
import EmptyState from '../components/EmptyState';
import SimpleBarChart from '../components/SimpleBarChart';
import EmployeeAvatar from '../components/EmployeeAvatar';
import AdminAttendanceModal from '../components/AdminAttendanceModal';
import { useAdminStore } from '../services/adminStore';

function getStatusTone(status) {
  if (status === 'Present') return 'green';
  if (status === 'Late' || status === 'On Leave' || status === 'Half Day') return 'orange';
  return 'red';
}

function csvEscape(val) {
  const s = String(val ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

export default function AdminAttendancePage() {
  const {
    token,
    dataMode,
    employees,
    staff,
    attendanceRecords,
    attendanceTrend,
    attendanceLoading,
    refreshAttendance,
    recordAttendanceView,
  } = useAdminStore();
  const { showToast } = useToast();

  const [selectedMonthKey, setSelectedMonthKey] = useState('2026-12');
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('employeeCode');
  const [sortDir, setSortDir] = useState('asc');
  const [selectedRecord, setSelectedRecord] = useState(null);

  const monthOption = useMemo(
    () =>
      ATTENDANCE_MONTH_OPTIONS.find((m) => m.key === selectedMonthKey) ||
      ATTENDANCE_MONTH_OPTIONS[2],
    [selectedMonthKey]
  );

  // In Demo mode, recompute rows for the selected month so KPIs, department bars,
  // table values, history modal, and CSV export all update dynamically.
  const activeRecords = useMemo(() => {
    if (dataMode === 'api') return attendanceRecords;
    return buildAdminAttendanceRecords(
      employees,
      staff,
      ENV.WORKING_DAYS_PER_MONTH,
      monthOption.key
    );
  }, [dataMode, attendanceRecords, employees, staff, monthOption.key]);

  useEffect(() => {
    if (dataMode === 'api') {
      refreshAttendance({
        month: monthOption.monthIndex + 1,
        year: monthOption.year,
      });
    }
  }, [dataMode, monthOption, refreshAttendance]);

  const departmentOptions = useMemo(() => {
    const unique = Array.from(
      new Set(activeRecords.map((r) => r.department).filter(Boolean))
    ).sort();
    return [
      { value: 'all', label: 'All departments' },
      ...unique.map((d) => ({ value: d, label: d })),
    ];
  }, [activeRecords]);

  const summary = useMemo(() => {
    const total = activeRecords.length;
    const present = activeRecords.filter((r) => r.todayStatus === 'Present').length;
    const late = activeRecords.filter((r) => r.todayStatus === 'Late').length;
    const onLeave = activeRecords.filter((r) => r.todayStatus === 'On Leave').length;
    const halfDay = activeRecords.filter((r) => r.todayStatus === 'Half Day').length;
    const absent = activeRecords.filter((r) => r.todayStatus === 'Absent').length;
    const avgRate = total
      ? Math.round(activeRecords.reduce((acc, r) => acc + (r.rate || 0), 0) / total)
      : 0;

    const deptGroups = activeRecords.reduce((acc, r) => {
      if (!acc[r.department]) acc[r.department] = { sum: 0, count: 0 };
      acc[r.department].sum += r.rate || 0;
      acc[r.department].count += 1;
      return acc;
    }, {});

    const departmentRates = Object.entries(deptGroups)
      .map(([name, { sum, count }]) => ({
        name,
        count,
        avgRate: count ? Math.round(sum / count) : 0,
      }))
      .sort((a, b) => b.avgRate - a.avgRate);

    return {
      total,
      present,
      late,
      onLeave,
      halfDay,
      absent,
      avgRate,
      departmentRates,
    };
  }, [activeRecords]);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = activeRecords.filter((r) => {
      if (departmentFilter !== 'all' && r.department !== departmentFilter) return false;
      if (statusFilter !== 'all' && r.todayStatus !== statusFilter) return false;
      if (!q) return true;
      return `${r.employeeCode} ${r.fullName} ${r.email} ${r.department} ${r.designation} ${r.todayStatus}`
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
      const as = String(av ?? '').trim().toLowerCase();
      const bs = String(bv ?? '').trim().toLowerCase();
      if (!as && bs) return 1;
      if (as && !bs) return -1;
      return as.localeCompare(bs, undefined, { numeric: true }) * mult;
    });
  }, [activeRecords, search, departmentFilter, statusFilter, sortBy, sortDir]);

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

  function handleOpenHistory(record) {
    recordAttendanceView({ n: record.fullName });
    setSelectedRecord(record);
  }

  function resetFilters() {
    setSearch('');
    setDepartmentFilter('all');
    setStatusFilter('all');
  }

  async function handleRefresh() {
    if (dataMode === 'api') {
      const ok = await refreshAttendance({
        month: monthOption.monthIndex + 1,
        year: monthOption.year,
      });
      if (ok) showToast(`Attendance refreshed for ${monthOption.label}`);
    } else {
      showToast(`Attendance refreshed for ${monthOption.label} (demo data)`);
    }
  }

  function handleExportCsv() {
    const headers = [
      'Employee ID',
      'Employee Name',
      'Department',
      'Today Status',
      'Check In',
      'Check Out',
      'Present Days',
      'Paid Leave',
      'Holidays',
      'Half Days',
      'Payable Days',
      'Attendance Rate %',
    ];
    const rows = filteredAndSorted.map((r) => [
      r.employeeCode,
      r.fullName,
      r.department,
      r.todayStatus,
      r.checkIn,
      r.checkOut,
      r.p,
      r.l,
      r.h,
      r.half,
      r.payableDays,
      r.rate,
    ]);
    const csv = [headers, ...rows].map((row) => row.map(csvEscape).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${BRAND.NAME.toLowerCase()}-attendance-${monthOption.key}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredAndSorted.length} attendance records`);
  }

  return (
    <div className="admin-page">
      <AdminPageHeader
        title="Attendance monitoring"
        subtitle={`Organisation-wide presence, punctuality, and monthly payable days (${ENV.WORKING_DAYS_PER_MONTH}-day cycle)`}
        badge={dataMode === 'api' ? 'Live API' : 'Demo mode'}
        badgeTone={dataMode === 'api' ? 'green' : 'blue'}
        actions={
          <>
            <button
              type="button"
              className="btn secondary"
              onClick={handleRefresh}
              disabled={attendanceLoading}
            >
              <RefreshCw size={15} className={attendanceLoading ? 'admin-spin' : ''} />
              Refresh
            </button>
            <button
              type="button"
              className="btn"
              onClick={handleExportCsv}
              disabled={!filteredAndSorted.length}
            >
              <Download size={15} />
              Export CSV
            </button>
          </>
        }
      />

      {/* Summary KPI Row */}
      <section className="admin-kpi-grid" aria-label="Attendance summary KPIs">
        <div className="admin-kpi-card">
          <StatCard
            label="Avg attendance rate"
            value={`${summary.avgRate}%`}
            note={`Across ${summary.total} tracked employees`}
            icon={<Users size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-green">
          <StatCard
            label="Present today"
            value={summary.present + summary.late}
            note={`${summary.present} on time · ${summary.late} late check-in`}
            icon={<UserCheck size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-orange">
          <StatCard
            label="On leave / half day"
            value={summary.onLeave + summary.halfDay}
            note={`${summary.onLeave} on leave · ${summary.halfDay} half day`}
            icon={<Clock size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-red">
          <StatCard
            label="Absent / inactive"
            value={summary.absent}
            note="Not checked in or exited"
            icon={<UserMinus size={17} />}
          />
        </div>
      </section>

      {/* Analytics Row */}
      <section className="admin-grid-2-asym">
        <div className="card">
          <div className="section-head">
            <div className="admin-card-title-group">
              <h2>Monthly attendance trend</h2>
              <small>Organisation-wide attendance percentage (illustrative demo)</small>
            </div>
            <Pill tone="blue">{monthOption.label}</Pill>
          </div>
          <SimpleBarChart
            data={attendanceTrend}
            series={[{ key: 'rate', label: 'Attendance %', color: 'brand' }]}
            maxValue={100}
            formatValue={(v) => `${v}%`}
            showValues
            ariaLabel="Monthly organisation attendance percentage trend"
          />
        </div>

        <div className="card">
          <div className="section-head">
            <div className="admin-card-title-group">
              <h2>Department attendance</h2>
              <small>Average payable-day rate per department</small>
            </div>
          </div>
          {summary.departmentRates.length ? (
            <div className="admin-dept-list" style={{ marginTop: 4 }}>
              {summary.departmentRates.map((dept) => (
                <div key={dept.name}>
                  <div className="admin-dept-row-head">
                    <b>{dept.name}</b>
                    <span>
                      {dept.avgRate}% · {dept.count}{' '}
                      {dept.count === 1 ? 'member' : 'members'}
                    </span>
                  </div>
                  <ProgressBar percent={dept.avgRate} />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No department data"
              description="Attendance rates by department will appear here."
            />
          )}
        </div>
      </section>

      {/* Monitoring Table */}
      <section className="card">
        <div className="section-head">
          <div className="admin-card-title-group">
            <h2>Employee attendance records</h2>
            <small>Opening a record logs an audit entry in View Log (/app/audit)</small>
          </div>
          <Pill tone="blue">
            {filteredAndSorted.length}{' '}
            {filteredAndSorted.length === 1 ? 'record' : 'records'}
          </Pill>
        </div>

        <FilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search ID, name, department…"
          filters={[
            {
              key: 'month',
              label: 'Select month',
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
            {
              key: 'status',
              label: 'Filter by today status',
              value: statusFilter,
              onChange: setStatusFilter,
              options: [
                { value: 'all', label: 'All statuses' },
                ...ATTENDANCE_STATUS_OPTIONS.map((s) => ({ value: s, label: s })),
              ],
            },
          ]}
          onReset={resetFilters}
        />

        {filteredAndSorted.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  {[
                    { key: 'employeeCode', label: 'Emp ID', sortable: true },
                    { key: 'fullName', label: 'Employee', sortable: true },
                    { key: 'department', label: 'Department', sortable: true },
                    { key: 'checkIn', label: 'Check in / out', sortable: false },
                    { key: 'todayStatus', label: 'Today', sortable: true },
                    { key: 'p', label: 'Present', sortable: true },
                    { key: 'l', label: 'Leave', sortable: true },
                    { key: 'h', label: 'Holiday', sortable: true },
                    { key: 'half', label: 'Half', sortable: true },
                    { key: 'payableDays', label: 'Payable', sortable: true },
                    { key: 'rate', label: 'Rate', sortable: true },
                    { key: 'history', label: 'History', sortable: false },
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
                {filteredAndSorted.map((record) => (
                  <tr
                    key={record.id}
                    className="clickable-row"
                    onClick={() => handleOpenHistory(record)}
                  >
                    <td>
                      <span className="admin-emp-code">{record.employeeCode}</span>
                    </td>
                    <td>
                      <div className="person">
                        <EmployeeAvatar name={record.fullName} src={record.avatarUrl} size="sm" />
                        <div>
                          <b>{record.fullName}</b>
                          <span className="admin-emp-sub">{record.designation}</span>
                        </div>
                      </div>
                    </td>
                    <td>{record.department}</td>
                    <td>
                      <span className="admin-att-time">
                        {record.checkIn}
                        <small>Out: {record.checkOut}</small>
                      </span>
                    </td>
                    <td>
                      <Pill tone={getStatusTone(record.todayStatus)}>
                        {record.todayStatus}
                      </Pill>
                    </td>
                    <td>{record.p}</td>
                    <td>{record.l}</td>
                    <td>{record.h}</td>
                    <td>{record.half}</td>
                    <td>
                      <b>{record.payableDays}</b>
                    </td>
                    <td className="admin-progress-cell">
                      <span>{record.rate}%</span>
                      <ProgressBar percent={record.rate} />
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="btn small soft"
                        onClick={() => handleOpenHistory(record)}
                      >
                        <Eye size={13} />
                        History
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={<Clock size={20} />}
            title="No matching attendance records"
            description="Try adjusting your search or filter selections."
            action={
              <button type="button" className="btn secondary small" onClick={resetFilters}>
                Clear filters
              </button>
            }
          />
        )}
      </section>

      <p className="footer-note">
        Note: Daily check-in/out times are illustrative in Demo mode. Viewing any employee&apos;s
        attendance history automatically records an audit entry in View Log.
      </p>

      {selectedRecord && (
        <AdminAttendanceModal
          record={selectedRecord}
          monthOption={monthOption}
          token={token}
          onClose={() => setSelectedRecord(null)}
        />
      )}
    </div>
  );
}
