import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Award,
  BarChart3,
  Building2,
  CheckSquare,
  CircleDot,
  Clock,
  Eye,
  FileCheck,
  IndianRupee,
  Megaphone,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react';
import { ADMIN_MODULE_ROADMAP } from '../../../seed/admin.seed';
import { ENV } from '../../../config/env';
import { formatINR } from '../../../utils/payroll';
import { timeNow } from '../../../utils/dateTime';
import StatCard from '../../../components/ui/StatCard';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';
import ProgressBar from '../../../components/ui/ProgressBar';
import CreateTaskModal from '../../shared/CreateTaskModal';
import ProjectFinanceModal from '../components/ProjectFinanceModal';
import AdminPageHeader from '../components/AdminPageHeader';
import SimpleBarChart from '../components/SimpleBarChart';
import EmptyState from '../components/EmptyState';
import { useAdminStore } from '../services/adminStore';

const MODULE_ICONS = {
  overview: ShieldCheck,
  finance: CircleDot,
  tasks: CheckSquare,
  employees: Users,
  attendance: Clock,
  leaves: FileCheck,
  reports: BarChart3,
  audit: Eye,
  departments: Building2,
  designations: Award,
  roles: UserCog,
  announcements: Megaphone,
  settings: Settings,
};

function formatCompactINR(value) {
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  if (value >= 1000) return `₹${Math.round(value / 1000)}K`;
  return formatINR(value);
}

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const {
    user,
    organizationName,
    dataMode,
    loading,
    lastRefreshed,
    refreshDashboard,
    metrics,
    projects,
    leaves,
    staff,
    viewLogs,
    financeTrend,
    attendanceTrend,
    announcementsPreview,
    teamActivity,
    updateLeaveStatus,
  } = useAdminStore();

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [activeProjectId, setActiveProjectId] = useState(null);

  const pendingLeaves = leaves.filter((l) => l.status === 'Pending');
  const firstName = user?.firstName || user?.fullName?.split(' ')[0] || 'Admin';

  return (
    <div className="admin-page">
      <AdminPageHeader
        title={`Welcome, ${firstName}`}
        subtitle={`${organizationName || 'Zyra'} Executive Overview · Last updated ${timeNow(lastRefreshed)}`}
        badge={dataMode === 'api' ? 'Live API' : 'Demo mode'}
        badgeTone={dataMode === 'api' ? 'green' : 'blue'}
        actions={
          <>
            <button
              type="button"
              className="btn secondary"
              onClick={refreshDashboard}
              disabled={loading}
            >
              <RefreshCw size={15} className={loading ? 'admin-spin' : ''} />
              {loading ? 'Refreshing…' : 'Refresh'}
            </button>
            <button
              type="button"
              className="btn secondary"
              onClick={() => navigate('/app/company')}
            >
              <Wallet size={15} />
              Company finance
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setTaskModalOpen(true)}
            >
              <Plus size={15} />
              Create task
            </button>
          </>
        }
      />

      {/* Primary KPI Strip */}
      <section className="admin-kpi-grid" aria-label="Key organization metrics">
        <div className="admin-kpi-card">
          <StatCard
            label="Team strength"
            value={metrics.totalEmployees}
            note={`${metrics.presentToday} active · ${metrics.onLeaveToday} on leave · ${metrics.invitedCount} invited`}
            icon={<Users size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-green">
          <StatCard
            label="Revenue received"
            value={formatINR(metrics.receivedAmount)}
            note={`${metrics.collectionPct}% of ${formatINR(metrics.contractValue)} contracted`}
            icon={<IndianRupee size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-orange">
          <StatCard
            label="Pending approvals"
            value={metrics.pendingApprovalsTotal}
            note={`${metrics.pendingLeavesCount} leave · ${metrics.pendingPaymentsCount} payments`}
            icon={<Clock size={17} />}
          />
        </div>
        <div className="admin-kpi-card tone-red">
          <StatCard
            label="Estimated payroll"
            value={formatINR(metrics.payrollEstimate)}
            note={`Based on ${staff.length} payroll records · ${ENV.WORKING_DAYS_PER_MONTH}-day cycle`}
            icon={<Activity size={17} />}
          />
        </div>
      </section>

      {/* Quick Navigation / Module Roadmap */}
      <section className="card">
        <div className="section-head">
          <div className="admin-card-title-group">
            <h2>Admin quick access</h2>
            <small>Active workspace modules and upcoming roadmap items</small>
          </div>
          <Pill tone="blue">Phase 1 active</Pill>
        </div>

        <div className="admin-quick-grid">
          {ADMIN_MODULE_ROADMAP.map((item) => {
            const Icon = MODULE_ICONS[item.key] || ShieldCheck;
            if (!item.ready) {
              return (
                <div
                  key={item.key}
                  className="admin-quick-btn planned"
                  aria-disabled="true"
                  title={`${item.label} is scheduled for Phase ${item.phase}`}
                >
                  <span className="admin-quick-icon">
                    <Icon size={16} />
                  </span>
                  <div className="admin-quick-meta">
                    <b>{item.label}</b>
                    <span>Phase {item.phase}</span>
                  </div>
                </div>
              );
            }
            return (
              <button
                key={item.key}
                type="button"
                className="admin-quick-btn"
                onClick={() => navigate(item.path)}
              >
                <span className="admin-quick-icon">
                  <Icon size={16} />
                </span>
                <div className="admin-quick-meta">
                  <b>{item.label}</b>
                  <span>Open module</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Analytics Row */}
      <section className="admin-grid-2-asym">
        <div className="card">
          <div className="section-head">
            <div className="admin-card-title-group">
              <h2>Cashflow &amp; collections</h2>
              <small>Monthly billed vs collected trend (illustrative demo)</small>
            </div>
            <button
              type="button"
              className="link-btn"
              onClick={() => navigate('/app/company')}
            >
              View finance →
            </button>
          </div>

          <SimpleBarChart
            data={financeTrend}
            series={[
              { key: 'billed', label: 'Billed', color: 'muted' },
              { key: 'collected', label: 'Collected', color: 'green' },
            ]}
            formatValue={formatCompactINR}
            ariaLabel="Monthly billed versus collected cashflow bar chart"
          />

          <div className="admin-summary-strip">
            <div className="admin-summary-box">
              <span>Contracted</span>
              <b>{formatINR(metrics.contractValue)}</b>
            </div>
            <div className="admin-summary-box">
              <span>Received</span>
              <b className="green">{formatINR(metrics.receivedAmount)}</b>
            </div>
            <div className="admin-summary-box">
              <span>Pending</span>
              <b className="orange">{formatINR(metrics.pendingAmount)}</b>
            </div>
            <div className="admin-summary-box">
              <span>Overdue</span>
              <b className="red">{formatINR(metrics.overdueAmount)}</b>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="section-head">
            <div className="admin-card-title-group">
              <h2>Attendance &amp; headcount</h2>
              <small>Monthly attendance rate and department distribution</small>
            </div>
            <button
              type="button"
              className="link-btn"
              onClick={() => navigate('/app/records')}
            >
              View records →
            </button>
          </div>

          <SimpleBarChart
            data={attendanceTrend}
            series={[{ key: 'rate', label: 'Attendance %', color: 'brand' }]}
            maxValue={100}
            formatValue={(v) => `${v}%`}
            showValues
            ariaLabel="Monthly attendance percentage trend"
          />

          <div className="admin-dept-list">
            {metrics.departmentBreakdown.slice(0, 4).map((dept) => (
              <div key={dept.name}>
                <div className="admin-dept-row-head">
                  <b>{dept.name}</b>
                  <span>
                    {dept.count} {dept.count === 1 ? 'member' : 'members'} ({dept.share}%)
                  </span>
                </div>
                <ProgressBar percent={dept.share} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Operations Row */}
      <section className="admin-grid-2-asym">
        <div className="card">
          <div className="section-head">
            <div className="admin-card-title-group">
              <h2>Active projects &amp; milestones</h2>
              <small>Click any project to manage payment stages</small>
            </div>
            <button
              type="button"
              className="link-btn"
              onClick={() => navigate('/app/tasks')}
            >
              Open task board →
            </button>
          </div>

          {projects.length ? (
            <DataTable headers={['Project', 'Document', 'Value', 'Collected', 'Status']}>
              {projects.map((project) => {
                const total = project.m.reduce((acc, m) => acc + (m.amount || 0), 0);
                const paid = project.m
                  .filter((m) => m.status === 'Paid')
                  .reduce((acc, m) => acc + (m.amount || 0), 0);
                const hasOverdue = project.m.some((m) => m.status === 'Overdue');
                const pct = total ? Math.round((paid / total) * 100) : 0;
                return (
                  <tr
                    key={project.id}
                    className="clickable-row"
                    onClick={() => setActiveProjectId(project.id)}
                  >
                    <td>
                      <b>{project.n}</b>
                    </td>
                    <td className="muted">{project.doc}</td>
                    <td>{formatINR(total)}</td>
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
          ) : (
            <EmptyState
              title="No projects yet"
              description="Projects and milestone schedules will appear here once added."
            />
          )}
        </div>

        <div className="card">
          <div className="section-head">
            <div className="admin-card-title-group">
              <h2>Pending leave requests</h2>
              <small>Quick MD review without leaving the dashboard</small>
            </div>
            <Pill tone={pendingLeaves.length ? 'orange' : 'green'}>
              {pendingLeaves.length} pending
            </Pill>
          </div>

          {pendingLeaves.length ? (
            <div>
              {pendingLeaves.map((leave) => (
                <div className="admin-list-item" key={leave.id}>
                  <div className="admin-list-main">
                    <b>{leave.name}</b>
                    <small>
                      {leave.dates} · {leave.reason}
                    </small>
                  </div>
                  <div className="admin-list-actions">
                    <button
                      type="button"
                      className="btn small soft"
                      onClick={() => updateLeaveStatus(leave.id, 'Approved')}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className="btn small secondary"
                      onClick={() => updateLeaveStatus(leave.id, 'Rejected')}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
              <div style={{ marginTop: 12 }}>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => navigate('/app/leave')}
                >
                  Open all leave requests →
                </button>
              </div>
            </div>
          ) : (
            <EmptyState
              title="All caught up"
              description="No pending leave requests require your approval right now."
            />
          )}
        </div>
      </section>

      {/* Pulse & Governance Row */}
      <section className="admin-grid-3">
        <div className="card">
          <div className="section-head">
            <div className="admin-card-title-group">
              <h2>Team activity</h2>
              <small>Recent workspace updates</small>
            </div>
            <Pill tone="green">Live demo</Pill>
          </div>
          {teamActivity.map((act) => (
            <div className="activity" key={act.title}>
              <div className="mini-avatar">{act.initials}</div>
              <div className="activity-main">
                <b>{act.title}</b>
                <small>{act.detail}</small>
              </div>
            </div>
          ))}
        </div>

        <div className="card">
          <div className="section-head">
            <div className="admin-card-title-group">
              <h2>Announcements</h2>
              <small>
                Published notices · synced live ({dataMode === 'api' ? 'API / Database' : 'session only'})
              </small>
            </div>
            <button
              type="button"
              className="link-btn"
              onClick={() => navigate('/app/admin/announcements')}
            >
              Manage →
            </button>
          </div>
          {announcementsPreview.length ? (
            announcementsPreview.map((notice) => (
              <div className="admin-list-item" key={notice.id}>
                <div className="admin-list-main">
                  <b>
                    {notice.pinned ? '📌 ' : ''}
                    {notice.title}
                  </b>
                  <small>{notice.detail}</small>
                </div>
                <Pill tone={notice.tone}>{notice.category}</Pill>
              </div>
            ))
          ) : (
            <EmptyState
              icon={<Megaphone size={20} />}
              title="No published announcements"
              description="Publish an announcement to highlight it here."
              action={
                <button
                  type="button"
                  className="btn small secondary"
                  onClick={() => navigate('/app/admin/announcements')}
                >
                  Open announcements
                </button>
              }
            />
          )}
        </div>

        <div className="card">
          <div className="section-head">
            <div className="admin-card-title-group">
              <h2>Audit &amp; view log</h2>
              <small>Attendance history access trail</small>
            </div>
            <button
              type="button"
              className="link-btn"
              onClick={() => navigate('/app/audit')}
            >
              View log →
            </button>
          </div>
          {viewLogs.length ? (
            viewLogs.slice(0, 4).map((log) => (
              <div className="admin-list-item" key={log.id}>
                <div className="admin-list-main">
                  <b>
                    {log.viewer} viewed {log.target}
                  </b>
                  <small>{log.timestamp}</small>
                </div>
                <Pill tone="blue">Viewed</Pill>
              </div>
            ))
          ) : (
            <EmptyState
              icon={<Eye size={20} />}
              title="No views logged yet"
              description="Open an employee's attendance history to record an entry here."
              action={
                <button
                  type="button"
                  className="btn small secondary"
                  onClick={() => navigate('/app/records')}
                >
                  Browse attendance records
                </button>
              }
            />
          )}
        </div>
      </section>

      {taskModalOpen && <CreateTaskModal onClose={() => setTaskModalOpen(false)} />}
      {activeProjectId && (
        <ProjectFinanceModal
          projectId={activeProjectId}
          onClose={() => setActiveProjectId(null)}
        />
      )}
    </div>
  );
}
