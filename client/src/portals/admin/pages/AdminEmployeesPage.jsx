import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Clock,
  Download,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  ToggleRight,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import { BRAND } from '../../../config/brand';
import { ROLE_SHORT_LABELS } from '../../../config/roles';
import { EMPLOYEE_STATUS_OPTIONS } from '../../../seed/admin.seed';
import { formatDateIN } from '../../../utils/dateTime';
import { useToast } from '../../../context/ToastContext';
import StatCard from '../../../components/ui/StatCard';
import Pill from '../../../components/ui/Pill';
import AdminPageHeader from '../components/AdminPageHeader';
import FilterBar from '../components/FilterBar';
import EmptyState from '../components/EmptyState';
import ConfirmModal from '../components/ConfirmModal';
import EmployeeAvatar from '../components/EmployeeAvatar';
import EmployeeFormModal from '../components/EmployeeFormModal';
import EmployeeProfileModal from '../components/EmployeeProfileModal';
import EmployeeStatusModal from '../components/EmployeeStatusModal';
import { useAdminStore } from '../services/adminStore';

function getStatusTone(status) {
  if (status === 'Active') return 'green';
  if (status === 'On Leave') return 'orange';
  return 'red';
}

function csvEscape(val) {
  const s = String(val ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

export default function AdminEmployeesPage() {
  const {
    user,
    dataMode,
    employees,
    departments,
    designations,
    employeesLoading,
    refreshEmployees,
    addEmployee,
    editEmployee,
    changeEmployeeStatus,
    removeEmployee,
  } = useAdminStore();

  const activeDepartmentNames = useMemo(
    () =>
      (departments || [])
        .filter((d) => d.status === 'Active')
        .map((d) => d.name),
    [departments]
  );
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [designationFilter, setDesignationFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('employeeCode');
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const [addOpen, setAddOpen] = useState(false);
  const [viewEmployee, setViewEmployee] = useState(null);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [statusEmployee, setStatusEmployee] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const departmentOptions = useMemo(() => {
    const unique = Array.from(new Set(employees.map((e) => e.department).filter(Boolean))).sort();
    return [{ value: 'all', label: 'All departments' }, ...unique.map((d) => ({ value: d, label: d }))];
  }, [employees]);

  const designationOptions = useMemo(() => {
    const unique = Array.from(new Set(employees.map((e) => e.designation).filter(Boolean))).sort();
    return [
      { value: 'all', label: 'All designations' },
      ...unique.map((d) => ({ value: d, label: d })),
    ];
  }, [employees]);

  const counts = useMemo(
    () => ({
      total: employees.length,
      active: employees.filter((e) => e.status === 'Active').length,
      onLeave: employees.filter((e) => e.status === 'On Leave').length,
      inactive: employees.filter((e) => e.status === 'Inactive').length,
    }),
    [employees]
  );

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = employees.filter((emp) => {
      if (departmentFilter !== 'all' && emp.department !== departmentFilter) return false;
      if (designationFilter !== 'all' && emp.designation !== designationFilter) return false;
      if (statusFilter !== 'all' && emp.status !== statusFilter) return false;
      if (!q) return true;
      return `${emp.employeeCode} ${emp.fullName} ${emp.email} ${emp.department} ${emp.designation} ${emp.status}`
        .toLowerCase()
        .includes(q);
    });

    const mult = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      const av = String(a[sortBy] ?? '').trim().toLowerCase();
      const bv = String(b[sortBy] ?? '').trim().toLowerCase();
      if (!av && bv) return 1;
      if (av && !bv) return -1;
      return av.localeCompare(bv, undefined, { numeric: true }) * mult;
    });
  }, [employees, search, departmentFilter, designationFilter, statusFilter, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageRows = filteredAndSorted.slice(startIdx, startIdx + pageSize);

  function toggleSort(column) {
    if (sortBy === column) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortDir('asc');
    }
    setPage(1);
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
    setDepartmentFilter('all');
    setDesignationFilter('all');
    setStatusFilter('all');
    setPage(1);
  }

  function handleExportCsv() {
    const headers = [
      'Employee ID',
      'Full Name',
      'Email',
      'Phone',
      'Department',
      'Designation',
      'Role',
      'Joining Date',
      'Status',
    ];
    const rows = filteredAndSorted.map((e) => [
      e.employeeCode,
      e.fullName,
      e.email,
      e.phone || '',
      e.department,
      e.designation,
      ROLE_SHORT_LABELS[e.role] || e.role,
      e.joiningDate || '',
      e.status,
    ]);
    const csv = [headers, ...rows].map((row) => row.map(csvEscape).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${BRAND.NAME.toLowerCase()}-employees.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredAndSorted.length} employee records`);
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    await removeEmployee(deleteTarget.id, { hard: false });
    setDeleteTarget(null);
  }

  return (
    <div className="admin-page">
      <AdminPageHeader
        title="Employee management"
        subtitle="Manage the organisation's employee directory, profiles, and employment statuses"
        badge={dataMode === 'api' ? 'Live API' : 'Demo mode'}
        badgeTone={dataMode === 'api' ? 'green' : 'blue'}
        actions={
          <>
            <button
              type="button"
              className="btn secondary"
              onClick={refreshEmployees}
              disabled={employeesLoading}
            >
              <RefreshCw size={15} className={employeesLoading ? 'admin-spin' : ''} />
              Refresh
            </button>
            <button
              type="button"
              className="btn secondary"
              onClick={handleExportCsv}
              disabled={!filteredAndSorted.length}
            >
              <Download size={15} />
              Export CSV
            </button>
            <button type="button" className="btn" onClick={() => setAddOpen(true)}>
              <Plus size={15} />
              Add employee
            </button>
          </>
        }
      />

      {/* Summary KPI Row */}
      <section className="admin-kpi-grid" aria-label="Employee status summary">
        <div className="admin-kpi-card">
          <StatCard
            label="Total employees"
            value={counts.total}
            note={`${departmentOptions.length - 1} departments represented`}
            icon={<Users size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-green">
          <StatCard
            label="Active"
            value={counts.active}
            note={
              counts.total
                ? `${Math.round((counts.active / counts.total) * 100)}% of workforce`
                : 'No records'
            }
            icon={<UserCheck size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-orange">
          <StatCard
            label="On leave"
            value={counts.onLeave}
            note="Currently marked on leave"
            icon={<Clock size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-red">
          <StatCard
            label="Inactive"
            value={counts.inactive}
            note="Deactivated or exited accounts"
            icon={<UserMinus size={17} />}
          />
        </div>
      </section>

      {/* Employee Directory Card */}
      <section className="card">
        <div className="section-head">
          <div className="admin-card-title-group">
            <h2>Employee directory</h2>
            <small>
              {filteredAndSorted.length} matching{' '}
              {filteredAndSorted.length === 1 ? 'employee' : 'employees'}
            </small>
          </div>
          <Pill tone="blue">Page {safePage} of {totalPages}</Pill>
        </div>

        <FilterBar
          searchValue={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          searchPlaceholder="Search ID, name, email, department…"
          filters={[
            {
              key: 'department',
              label: 'Filter by department',
              value: departmentFilter,
              onChange: (val) => {
                setDepartmentFilter(val);
                setPage(1);
              },
              options: departmentOptions,
            },
            {
              key: 'designation',
              label: 'Filter by designation',
              value: designationFilter,
              onChange: (val) => {
                setDesignationFilter(val);
                setPage(1);
              },
              options: designationOptions,
            },
            {
              key: 'status',
              label: 'Filter by status',
              value: statusFilter,
              onChange: (val) => {
                setStatusFilter(val);
                setPage(1);
              },
              options: [
                { value: 'all', label: 'All statuses' },
                ...EMPLOYEE_STATUS_OPTIONS.map((st) => ({ value: st, label: st })),
              ],
            },
          ]}
          onReset={resetFilters}
        />

        {pageRows.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  {[
                    { key: 'employeeCode', label: 'Emp ID', sortable: true },
                    { key: 'fullName', label: 'Employee', sortable: true },
                    { key: 'department', label: 'Department', sortable: true },
                    { key: 'designation', label: 'Designation', sortable: true },
                    { key: 'email', label: 'Email', sortable: false },
                    { key: 'joiningDate', label: 'Joining date', sortable: true },
                    { key: 'status', label: 'Status', sortable: true },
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
                {pageRows.map((emp) => {
                  const isSelf =
                    Boolean(user?.email) &&
                    String(emp.email).toLowerCase() === String(user.email).toLowerCase();
                  return (
                    <tr
                      key={emp.id}
                      className="clickable-row"
                      onClick={() => setViewEmployee(emp)}
                    >
                      <td>
                        <span className="admin-emp-code">{emp.employeeCode}</span>
                      </td>
                      <td>
                        <div className="person">
                          <EmployeeAvatar name={emp.fullName} src={emp.avatarUrl} size="sm" />
                          <div>
                            <b>{emp.fullName}</b>
                            <span className="admin-emp-sub">
                              {ROLE_SHORT_LABELS[emp.role] || emp.role}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>{emp.department}</td>
                      <td>{emp.designation}</td>
                      <td>{emp.email}</td>
                      <td>{emp.joiningDate ? formatDateIN(emp.joiningDate) : '—'}</td>
                      <td>
                        <Pill tone={getStatusTone(emp.status)}>{emp.status}</Pill>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="admin-icon-actions">
                          <button
                            type="button"
                            className="admin-icon-btn"
                            title="View profile"
                            aria-label={`View profile of ${emp.fullName}`}
                            onClick={() => setViewEmployee(emp)}
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            type="button"
                            className="admin-icon-btn"
                            title="Edit details"
                            aria-label={`Edit ${emp.fullName}`}
                            onClick={() => setEditingEmployee(emp)}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className="admin-icon-btn"
                            title="Change status"
                            aria-label={`Change status of ${emp.fullName}`}
                            onClick={() => setStatusEmployee(emp)}
                          >
                            <ToggleRight size={14} />
                          </button>
                          <button
                            type="button"
                            className="admin-icon-btn danger"
                            title={isSelf ? 'Cannot deactivate your own account' : 'Deactivate employee'}
                            aria-label={`Deactivate ${emp.fullName}`}
                            disabled={isSelf || emp.status === 'Inactive'}
                            onClick={() => setDeleteTarget(emp)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={<Users size={20} />}
            title="No matching employees"
            description="Adjust your search or filters, or add a new employee to the directory."
            action={
              <button type="button" className="btn secondary small" onClick={resetFilters}>
                Clear filters
              </button>
            }
          />
        )}

        {/* Pagination */}
        {filteredAndSorted.length > 0 && (
          <div className="admin-pagination">
            <div>
              Showing <b>{startIdx + 1}</b>–
              <b>{Math.min(startIdx + pageSize, filteredAndSorted.length)}</b> of{' '}
              <b>{filteredAndSorted.length}</b> employees
            </div>
            <div className="admin-pagination-controls">
              <label htmlFor="empPageSize" className="muted">
                Rows:
              </label>
              <select
                id="empPageSize"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
              >
                {[5, 10, 20].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="admin-page-btn"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Prev
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  className={`admin-page-btn ${safePage === pageNum ? 'active' : ''}`}
                  onClick={() => setPage(pageNum)}
                >
                  {pageNum}
                </button>
              ))}
              <button
                type="button"
                className="admin-page-btn"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>

      <p className="footer-note">
        Note: Deactivating an employee marks their status as Inactive and records a leaving date
        while preserving attendance, leave, and payroll history. Self-deactivation and removing the
        last active Admin are blocked.
      </p>

      {/* Modals */}
      {addOpen && (
        <EmployeeFormModal
          mode="add"
          existingEmployees={employees}
          departmentOptions={activeDepartmentNames}
          designationOptions={designations}
          onSave={addEmployee}
          onClose={() => setAddOpen(false)}
        />
      )}

      {editingEmployee && (
        <EmployeeFormModal
          mode="edit"
          employee={editingEmployee}
          existingEmployees={employees}
          departmentOptions={activeDepartmentNames}
          designationOptions={designations}
          onSave={(payload) => editEmployee(editingEmployee.id, payload)}
          onClose={() => setEditingEmployee(null)}
        />
      )}

      {viewEmployee && (
        <EmployeeProfileModal
          employee={viewEmployee}
          onClose={() => setViewEmployee(null)}
          onEdit={(emp) => {
            setViewEmployee(null);
            setEditingEmployee(emp);
          }}
          onChangeStatus={(emp) => {
            setViewEmployee(null);
            setStatusEmployee(emp);
          }}
        />
      )}

      {statusEmployee && (
        <EmployeeStatusModal
          employee={statusEmployee}
          onConfirm={changeEmployeeStatus}
          onClose={() => setStatusEmployee(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmModal
          title="Deactivate employee"
          message={`Are you sure you want to deactivate ${deleteTarget.fullName} (${deleteTarget.employeeCode})? Their status will be changed to Inactive and historical records will be preserved.`}
          confirmLabel="Deactivate"
          tone="danger"
          onConfirm={handleConfirmDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
