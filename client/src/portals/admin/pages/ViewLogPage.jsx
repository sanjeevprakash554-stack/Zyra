import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownUp,
  Download,
  Eye,
  FileCheck,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { BRAND } from '../../../config/brand';
import { useToast } from '../../../context/ToastContext';
import StatCard from '../../../components/ui/StatCard';
import DataTable from '../../../components/ui/DataTable';
import Modal from '../../../components/ui/Modal';
import Pill from '../../../components/ui/Pill';
import AdminPageHeader from '../components/AdminPageHeader';
import FilterBar from '../components/FilterBar';
import EmptyState from '../components/EmptyState';
import { useAdminStore } from '../services/adminStore';

const AUDIT_MODULE_OPTIONS = [
  'Auth',
  'Security',
  'Leave',
  'Finance',
  'Payroll',
  'Attendance',
  'Announcements',
  'Departments',
  'Designations',
  'User & Roles',
  'Settings',
  'Employees',
  'Projects',
];

function getModuleTone(mod) {
  if (mod === 'Attendance') return 'blue';
  if (mod === 'Leave') return 'orange';
  if (mod === 'Finance' || mod === 'Payroll' || mod === 'Projects') return 'green';
  if (mod === 'Settings' || mod === 'Security') return 'red';
  return 'blue';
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

function formatJsonBlock(obj) {
  if (obj === null || obj === undefined) return '—';
  try {
    return JSON.stringify(obj, null, 2);
  } catch {
    return String(obj);
  }
}

export default function ViewLogPage() {
  const {
    dataMode,
    auditLogs,
    auditLogsLoading,
    apiAuditPagination,
    refreshAuditLogs,
    viewLogs,
    viewLogsLoading,
    refreshViewLogs,
  } = useAdminStore();
  const { showToast } = useToast();
  const isApi = dataMode === 'api';

  const [activeTab, setActiveTab] = useState('system');
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [selectedLog, setSelectedLog] = useState(null);

  const loadApiAudit = useCallback(async () => {
    if (!isApi) return true;
    return refreshAuditLogs({
      search,
      module: moduleFilter,
      action: actionFilter,
      status: statusFilter,
      from: fromDate,
      to: toDate,
      sortDir,
      page,
      pageSize,
    });
  }, [isApi, refreshAuditLogs, search, moduleFilter, actionFilter, statusFilter, fromDate, toDate, sortDir, page, pageSize]);

  useEffect(() => {
    if (isApi) {
      loadApiAudit();
    }
  }, [isApi, loadApiAudit]);

  useEffect(() => {
    if (isApi) {
      refreshViewLogs();
    }
  }, [isApi, refreshViewLogs]);

  const actionOptions = useMemo(() => {
    const unique = Array.from(new Set(auditLogs.map((e) => e.action).filter(Boolean))).sort();
    return [{ value: 'all', label: 'All actions' }, ...unique.map((a) => ({ value: a, label: a }))];
  }, [auditLogs]);

  const kpis = useMemo(
    () => ({
      total: isApi ? apiAuditPagination.total : auditLogs.length,
      attendance: viewLogs.length,
      leave: auditLogs.filter((e) => e.module === 'Leave').length,
      financeConfig: auditLogs.filter((e) =>
        ['Finance', 'Payroll', 'Projects', 'Announcements', 'Settings', 'Employees', 'Security', 'Auth'].includes(
          e.module
        )
      ).length,
    }),
    [isApi, apiAuditPagination.total, auditLogs, viewLogs.length]
  );

  const filteredSystemLogs = useMemo(() => {
    if (isApi) return auditLogs;
    const q = search.trim().toLowerCase();
    const list = auditLogs.filter((e) => {
      if (moduleFilter !== 'all' && e.module !== moduleFilter) return false;
      if (actionFilter !== 'all' && e.action !== actionFilter) return false;
      if (statusFilter !== 'all' && (e.status || 'success') !== statusFilter) return false;
      if (fromDate && e.sortTs && e.sortTs < new Date(fromDate).getTime()) return false;
      if (toDate && e.sortTs) {
        const end = new Date(toDate);
        end.setUTCHours(23, 59, 59, 999);
        if (e.sortTs > end.getTime()) return false;
      }
      if (!q) return true;
      return `${e.timestamp} ${e.actor} ${e.module} ${e.action} ${e.description} ${e.target} ${e.recordId}`
        .toLowerCase()
        .includes(q);
    });
    return [...list].sort((a, b) =>
      sortDir === 'desc' ? (b.sortTs || 0) - (a.sortTs || 0) : (a.sortTs || 0) - (b.sortTs || 0)
    );
  }, [isApi, auditLogs, search, moduleFilter, actionFilter, statusFilter, fromDate, toDate, sortDir]);

  const filteredViewLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = viewLogs.filter((log) => {
      if (!q) return true;
      return `${log.viewer} ${log.target} ${log.timestamp}`.toLowerCase().includes(q);
    });
    return [...list].sort((a, b) =>
      sortDir === 'desc' ? (b.sortTs || 0) - (a.sortTs || 0) : (a.sortTs || 0) - (b.sortTs || 0)
    );
  }, [viewLogs, search, sortDir]);

  const totalPages = isApi ? Math.max(1, apiAuditPagination.totalPages || 1) : 1;
  const totalCount = isApi ? apiAuditPagination.total || 0 : filteredSystemLogs.length;

  function handleTabChange(nextTab) {
    if (nextTab !== activeTab) {
      setSearch('');
      setModuleFilter('all');
      setActionFilter('all');
      setStatusFilter('all');
      setFromDate('');
      setToDate('');
      setPage(1);
      setActiveTab(nextTab);
    }
  }

  function resetFilters() {
    setSearch('');
    setModuleFilter('all');
    setActionFilter('all');
    setStatusFilter('all');
    setFromDate('');
    setToDate('');
    setPage(1);
  }

  async function handleRefresh() {
    if (isApi) {
      const [okAudit, okView] = await Promise.all([loadApiAudit(), refreshViewLogs()]);
      if (okAudit && okView) showToast('Audit logs synced from PostgreSQL');
    } else {
      showToast('Audit logs refreshed (session data)');
    }
  }

  function handleExportCsv() {
    if (activeTab === 'attendance') {
      if (!filteredViewLogs.length) {
        showToast('No attendance view logs to export');
        return;
      }
      const headers = ['Viewed By', 'Whose Record', 'Date and Time', 'Persistence'];
      const rows = filteredViewLogs.map((l) => [
        l.viewer,
        l.target,
        l.timestamp,
        l.persistence || 'Session only',
      ]);
      downloadCsv(
        [headers, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n'),
        `${BRAND.NAME.toLowerCase()}-attendance-view-log.csv`
      );
      showToast(`Exported ${filteredViewLogs.length} attendance view log entries`);
      return;
    }

    if (!filteredSystemLogs.length) {
      showToast('No system audit events to export');
      return;
    }
    const headers = [
      'Timestamp',
      'Actor',
      'Actor Email',
      'Module',
      'Action',
      'Status',
      'Target',
      'Description',
      'Record ID',
      'IP Address',
      'Persistence',
    ];
    const rows = filteredSystemLogs.map((e) => [
      e.timestamp,
      e.actor,
      e.actorEmail || '',
      e.module,
      e.action,
      e.status || 'success',
      e.target || '',
      e.description,
      e.recordId || '',
      e.ipAddress || '',
      e.persistence,
    ]);
    downloadCsv(
      [headers, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n'),
      `${BRAND.NAME.toLowerCase()}-system-audit-log.csv`
    );
    showToast(`Exported ${filteredSystemLogs.length} audit log events`);
  }

  const activeExportCount =
    activeTab === 'attendance' ? filteredViewLogs.length : filteredSystemLogs.length;
  const isBusy = activeTab === 'attendance' ? viewLogsLoading : auditLogsLoading;

  return (
    <div className="admin-page">
      <AdminPageHeader
        title="Audit logs & view log"
        subtitle="Append-only security, administrative, and attendance-view audit console"
        badge={isApi ? 'API / Database' : 'Session only'}
        badgeTone={isApi ? 'green' : 'orange'}
        actions={
          <>
            <button
              type="button"
              className="btn secondary"
              onClick={handleRefresh}
              disabled={isBusy}
            >
              <RefreshCw size={15} className={isBusy ? 'admin-spin' : ''} />
              Refresh
            </button>
            <button
              type="button"
              className="btn secondary"
              onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
            >
              <ArrowDownUp size={15} />
              {sortDir === 'desc' ? 'Newest first' : 'Oldest first'}
            </button>
            <button
              type="button"
              className="btn"
              onClick={handleExportCsv}
              disabled={!activeExportCount}
            >
              <Download size={15} />
              Export CSV
            </button>
          </>
        }
      />

      {/* KPI Strip */}
      <section className="admin-kpi-grid" aria-label="Audit summary KPIs">
        <div className="admin-kpi-card">
          <StatCard
            label="Total events"
            value={kpis.total}
            note={isApi ? 'Stored in PostgreSQL' : 'Session-only trail'}
            icon={<Activity size={17} />}
          />
        </div>
        <div className="admin-kpi-card">
          <StatCard
            label="Attendance views"
            value={kpis.attendance}
            note={isApi ? 'API / Database backed' : 'Session only'}
            icon={<Eye size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-orange">
          <StatCard
            label="Leave decisions"
            value={kpis.leave}
            note="Approvals & rejections"
            icon={<FileCheck size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-green">
          <StatCard
            label="Security & config"
            value={kpis.financeConfig}
            note="Auth, payroll, roles & staff"
            icon={<Wallet size={17} />}
          />
        </div>
      </section>

      {/* Tabbed Audit Console */}
      <section className="card">
        <div className="admin-tabs" role="tablist" aria-label="Audit log views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'system'}
            className={`admin-tab-btn ${activeTab === 'system' ? 'active' : ''}`}
            onClick={() => handleTabChange('system')}
          >
            System audit trail ({isApi ? apiAuditPagination.total : auditLogs.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'attendance'}
            className={`admin-tab-btn ${activeTab === 'attendance' ? 'active' : ''}`}
            onClick={() => handleTabChange('attendance')}
          >
            Attendance view log ({viewLogs.length})
          </button>
        </div>

        <FilterBar
          searchValue={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          searchPlaceholder={
            activeTab === 'attendance'
              ? 'Search viewer, employee, or timestamp…'
              : 'Search actor, module, action, description, ID…'
          }
          filters={
            activeTab === 'system'
              ? [
                  {
                    key: 'module',
                    label: 'Filter by module',
                    value: moduleFilter,
                    onChange: (v) => {
                      setModuleFilter(v);
                      setPage(1);
                    },
                    options: [
                      { value: 'all', label: 'All modules' },
                      ...AUDIT_MODULE_OPTIONS.map((m) => ({ value: m, label: m })),
                    ],
                  },
                  {
                    key: 'action',
                    label: 'Filter by action',
                    value: actionFilter,
                    onChange: (v) => {
                      setActionFilter(v);
                      setPage(1);
                    },
                    options: actionOptions,
                  },
                  {
                    key: 'status',
                    label: 'Filter by status',
                    value: statusFilter,
                    onChange: (v) => {
                      setStatusFilter(v);
                      setPage(1);
                    },
                    options: [
                      { value: 'all', label: 'All statuses' },
                      { value: 'success', label: 'Success' },
                      { value: 'failure', label: 'Failure' },
                    ],
                  },
                ]
              : []
          }
          onReset={resetFilters}
        />

        {activeTab === 'system' && (
          <div className="admin-filter-controls" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
            <label htmlFor="auditFrom" className="muted" style={{ fontSize: 12 }}>
              From:
            </label>
            <input
              id="auditFrom"
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
            />
            <label htmlFor="auditTo" className="muted" style={{ fontSize: 12 }}>
              To:
            </label>
            <input
              id="auditTo"
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
            />
          </div>
        )}

        {activeTab === 'system' ? (
          auditLogsLoading ? (
            <p className="muted" style={{ padding: '20px 0' }}>Loading audit logs…</p>
          ) : filteredSystemLogs.length ? (
            <>
              <DataTable
                headers={[
                  'Timestamp',
                  'Actor',
                  'Module',
                  'Action',
                  'Status',
                  'Description',
                  'Record ID',
                  'Persistence',
                ]}
              >
                {filteredSystemLogs.map((entry) => (
                  <tr
                    key={entry.id}
                    className="clickable-row"
                    onClick={() => setSelectedLog(entry)}
                  >
                    <td style={{ whiteSpace: 'nowrap' }}>{entry.timestamp}</td>
                    <td>
                      <b>{entry.actor}</b>
                      {entry.actorEmail && <span className="admin-emp-sub">{entry.actorEmail}</span>}
                    </td>
                    <td>
                      <Pill tone={getModuleTone(entry.module)}>{entry.module}</Pill>
                    </td>
                    <td>{entry.action}</td>
                    <td>
                      <Pill tone={entry.status === 'failure' ? 'red' : 'green'}>
                        {entry.status === 'failure' ? 'Failure' : 'Success'}
                      </Pill>
                    </td>
                    <td>{entry.description}</td>
                    <td className="muted">{entry.recordId || '—'}</td>
                    <td>
                      <Pill tone={entry.persistence === 'API / Database' ? 'green' : 'orange'}>
                        {entry.persistence}
                      </Pill>
                    </td>
                  </tr>
                ))}
              </DataTable>

              {isApi && (
                <div className="admin-pagination">
                  <div>
                    Page <b>{page}</b> of <b>{totalPages}</b> ({totalCount} total events)
                  </div>
                  <div className="admin-pagination-controls">
                    <label htmlFor="auditPageSize" className="muted">
                      Rows:
                    </label>
                    <select
                      id="auditPageSize"
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setPage(1);
                      }}
                    >
                      {[10, 25, 50, 100].map((size) => (
                        <option key={size} value={size}>
                          {size}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="admin-page-btn"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Prev
                    </button>
                    <button
                      type="button"
                      className="admin-page-btn"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <EmptyState
              icon={<ShieldCheck size={20} />}
              title={totalCount ? 'No matching audit events' : 'No audit events recorded yet'}
              description={
                totalCount
                  ? 'Try adjusting your search, date range, or filter selections.'
                  : 'Security, role, user, department, designation, leave, payroll, and project actions are logged automatically.'
              }
              action={
                (search || moduleFilter !== 'all' || actionFilter !== 'all' || statusFilter !== 'all' || fromDate || toDate) && (
                  <button type="button" className="btn secondary small" onClick={resetFilters}>
                    Clear filters
                  </button>
                )
              }
            />
          )
        ) : filteredViewLogs.length ? (
          <DataTable headers={['Viewed by', 'Whose record', 'Date and time', 'Persistence']}>
            {filteredViewLogs.map((log) => (
              <tr key={log.id}>
                <td>
                  <b>{log.viewer}</b>
                </td>
                <td>{log.target}</td>
                <td>{log.timestamp}</td>
                <td>
                  <Pill tone={log.persistence === 'API / Database' ? 'green' : 'orange'}>
                    {log.persistence || 'Session only'}
                  </Pill>
                </td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <EmptyState
            icon={<Eye size={20} />}
            title={viewLogs.length ? 'No matching view logs' : 'No views yet'}
            description={
              viewLogs.length
                ? 'Try clearing your search query.'
                : 'Open any employee attendance history from Attendance Monitoring or Attendance Records to log an entry.'
            }
            action={
              viewLogs.length > 0 && (
                <button type="button" className="btn secondary small" onClick={resetFilters}>
                  Clear search
                </button>
              )
            }
          />
        )}
      </section>

      <p className="footer-note">
        {isApi ? (
          <>
            Persistence &amp; immutability: Audit logs are <b>append-only</b> in PostgreSQL via{' '}
            <code>GET /api/admin/audit-logs</code> (protected by <code>Audit Logs:View</code>) and
            automatically redact passwords, hashes, tokens, session IDs, and secrets.
          </>
        ) : (
          <>
            Persistence disclosure: Running in <b>Demo mode</b>. Audit entries shown above are{' '}
            <b>Session only</b>. Switch to API mode for persistent PostgreSQL audit logs.
          </>
        )}
      </p>

      {selectedLog && (
        <Modal
          title={`Audit event · ${selectedLog.module} — ${selectedLog.action}`}
          wide
          onClose={() => setSelectedLog(null)}
        >
          <div className="admin-detail-grid" style={{ marginBottom: 14 }}>
            <div className="admin-detail-card">
              <h4>Event details</h4>
              <div className="admin-detail-row">
                <span>Timestamp</span>
                <b>{selectedLog.timestamp}</b>
              </div>
              <div className="admin-detail-row">
                <span>Actor</span>
                <b>{selectedLog.actor}</b>
              </div>
              {selectedLog.actorEmail && (
                <div className="admin-detail-row">
                  <span>Actor email</span>
                  <b>{selectedLog.actorEmail}</b>
                </div>
              )}
              <div className="admin-detail-row">
                <span>Status</span>
                <Pill tone={selectedLog.status === 'failure' ? 'red' : 'green'}>
                  {selectedLog.status === 'failure' ? 'Failure' : 'Success'}
                </Pill>
              </div>
              <div className="admin-detail-row">
                <span>Target</span>
                <b>{selectedLog.target || '—'}</b>
              </div>
              <div className="admin-detail-row">
                <span>Record ID</span>
                <b>{selectedLog.recordId || '—'}</b>
              </div>
            </div>

            <div className="admin-detail-card">
              <h4>Request context</h4>
              <div className="admin-detail-row">
                <span>Entity type</span>
                <b>{selectedLog.entityType || '—'}</b>
              </div>
              <div className="admin-detail-row">
                <span>IP address</span>
                <b>{selectedLog.ipAddress || '—'}</b>
              </div>
              <div className="admin-detail-row">
                <span>User agent</span>
                <b style={{ wordBreak: 'break-word' }}>{selectedLog.userAgent || '—'}</b>
              </div>
              <div className="admin-detail-row">
                <span>Persistence</span>
                <Pill tone={selectedLog.persistence === 'API / Database' ? 'green' : 'orange'}>
                  {selectedLog.persistence}
                </Pill>
              </div>
            </div>
          </div>

          <p style={{ margin: '0 0 12px' }}>
            <b>Description:</b> {selectedLog.description || '—'}
          </p>

          {(selectedLog.beforeState || selectedLog.afterState) && (
            <div className="admin-detail-grid" style={{ marginBottom: 12 }}>
              <div className="admin-detail-card">
                <h4>Before state</h4>
                <pre style={{ margin: 0, fontSize: 11, overflowX: 'auto', whiteSpace: 'pre-wrap' }}>
                  {formatJsonBlock(selectedLog.beforeState)}
                </pre>
              </div>
              <div className="admin-detail-card">
                <h4>After state</h4>
                <pre style={{ margin: 0, fontSize: 11, overflowX: 'auto', whiteSpace: 'pre-wrap' }}>
                  {formatJsonBlock(selectedLog.afterState)}
                </pre>
              </div>
            </div>
          )}

          {selectedLog.metadata && (
            <div className="admin-detail-card" style={{ marginBottom: 12 }}>
              <h4>Metadata (sanitized)</h4>
              <pre style={{ margin: 0, fontSize: 11, overflowX: 'auto', whiteSpace: 'pre-wrap' }}>
                {formatJsonBlock(selectedLog.metadata)}
              </pre>
            </div>
          )}

          <div className="modal-actions">
            <button type="button" className="btn secondary" onClick={() => setSelectedLog(null)}>
              Close
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
