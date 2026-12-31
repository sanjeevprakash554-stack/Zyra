import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, IndianRupee, TrendingUp, Users } from 'lucide-react';
import { ROLES, ROLE_SHORT_LABELS } from '../../config/roles';
import { INITIAL_UPCOMING_ITEMS } from '../../seed/shared.seed';
import { INITIAL_TEAM_ACTIVITY } from '../../seed/admin.seed';
import { calculateTodayWorkProgress, timeNow } from '../../utils/dateTime';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import StatCard from '../../components/ui/StatCard';
import Pill from '../../components/ui/Pill';
import ProgressBar from '../../components/ui/ProgressBar';
import CreateTaskModal from './CreateTaskModal';
import { formatINR } from '../../utils/payroll';

export default function DashboardPage() {
  const { user, role } = useAuth();
  const {
    checkedIn,
    checkedOutToday,
    checkinTime,
    checkoutTime,
    todayLogs,
    toggleAttendance,
    tasks,
    leaves,
    employees,
    payments,
    helpdeskTickets,
    staff,
  } = useWorkspace();
  const navigate = useNavigate();
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(id);
  }, []);

  const workProgress = calculateTodayWorkProgress(todayLogs, now, 8);

  const inProgressCount = tasks.filter((t) => t.status === 'In Progress').length;
  const pendingApprovals = leaves.filter((l) => l.status === 'Pending').length;
  const openHelpdeskCount = helpdeskTickets.filter((t) => t.status !== 'Resolved').length;
  const pendingResignationsCount = staff.filter((m) => Boolean(m.req)).length;
  const activeCount = employees.filter((e) => e.status === 'Present' || e.status === 'Active').length;
  const paymentsTotal = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
  const greeting =
    role === ROLES.USER
      ? `Good afternoon, ${user?.firstName || 'Teenu'} 👋`
      : `Welcome, ${user?.firstName || ROLE_SHORT_LABELS[role]} 👋`;

  const upcomingCard = (
    <div className="card">
      <div className="section-head">
        <h2>Upcoming</h2>
        <button className="link-btn" onClick={() => navigate('/app/time-leave?tab=calendar')}>
          Open calendar →
        </button>
      </div>
      {INITIAL_UPCOMING_ITEMS.map((item) => (
        <div className="activity" key={item.title}>
          <span className={`dot ${item.tone}`} />
          <div className="activity-main">
            <b>{item.title}</b>
            <small>{item.time}</small>
          </div>
          <Pill tone={item.tone}>{item.tag}</Pill>
        </div>
      ))}
    </div>
  );

  const tasksCard = (
    <div className="card">
      <div className="section-head">
        <h2>My tasks</h2>
        {(role === ROLES.USER || role === ROLES.ADMIN) && (
          <button className="link-btn" onClick={() => navigate('/app/tasks')}>
            View board →
          </button>
        )}
      </div>
      {tasks.slice(0, 3).map((t) => {
        const tone =
          t.status === 'Completed' ? 'green' : t.status === 'In Progress' ? 'blue' : 'orange';
        return (
          <div className="activity" key={t.id}>
            <span className="dot" />
            <div className="activity-main">
              <b>{t.title}</b>
              <small>
                {t.assignee} · Due {t.due}
              </small>
            </div>
            <Pill tone={tone}>{t.status}</Pill>
          </div>
        );
      })}
    </div>
  );

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>{greeting}</h1>
          <div className="muted">Here&apos;s what&apos;s happening with your team today.</div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {role === ROLES.ADMIN && (
            <button className="btn secondary" onClick={() => navigate('/app/people')}>
              ＋ Deploy HR / Member
            </button>
          )}
          {(role === ROLES.USER || role === ROLES.ADMIN) && (
            <button className="btn" onClick={() => setTaskModalOpen(true)}>
              ＋ Create task
            </button>
          )}
        </div>
      </div>

      <div className="grid stats">
        <StatCard
          label="Active team"
          value={activeCount || 0}
          note={`of ${employees.length} team members`}
          icon={<Users size={17} />}
        />
        {role === ROLES.HR ? (
          <StatCard
            label="Open helpdesk tickets"
            value={openHelpdeskCount}
            note={`${pendingResignationsCount} exit request${pendingResignationsCount === 1 ? '' : 's'}`}
            icon={<TrendingUp size={17} />}
          />
        ) : (
          <StatCard
            label="Tasks in progress"
            value={inProgressCount}
            note="Across active projects"
            icon={<TrendingUp size={17} />}
          />
        )}
        <StatCard
          label="Pending leave approvals"
          value={pendingApprovals}
          note="Awaiting review"
          icon={<Clock size={17} />}
        />
        {role === ROLES.HR && (
          <StatCard
            label="Payments tracked"
            value={formatINR(paymentsTotal)}
            note={`${payments.length} payment records`}
            icon={<IndianRupee size={17} />}
          />
        )}
      </div>

      {role === ROLES.HR ? (
        <div className="grid two">
          {upcomingCard}
          <div className="card">
            <div className="section-head">
              <h2>Pending HR requests</h2>
              <button className="link-btn" onClick={() => navigate('/app/time-leave?tab=leave')}>
                Review leaves →
              </button>
            </div>
            {leaves.filter((l) => l.status === 'Pending').slice(0, 3).map((l) => (
              <div className="activity" key={`lv-${l.id}`}>
                <span className="dot orange" />
                <div className="activity-main">
                  <b>{l.name} · Leave request</b>
                  <small>{l.dates} · {l.reason}</small>
                </div>
                <Pill tone="orange">{l.leaveType || 'Leave'}</Pill>
              </div>
            ))}
            {staff.filter((m) => m.req).slice(0, 2).map((m) => (
              <div className="activity" key={`ex-${m.id}`}>
                <span className="dot red" />
                <div className="activity-main">
                  <b>{m.n} · Exit requested</b>
                  <small>Last day: {m.req}</small>
                </div>
                <Pill tone="red">Exit</Pill>
              </div>
            ))}
            {pendingApprovals === 0 && pendingResignationsCount === 0 && (
              <p className="muted" style={{ margin: 0 }}>No pending leave or exit requests.</p>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="grid two">
            <div className="card">
              <div className="section-head">
                <h2>My attendance</h2>
                <button className="link-btn" onClick={() => navigate('/app/time-leave?tab=checkin')}>
                  View details →
                </button>
              </div>
              <div className="attendance-box">
                <div>
                  <div className="clock">{timeNow()}</div>
                  <div className="muted">
                    {checkedIn
                      ? `Checked in at ${timeNow(checkinTime)}`
                      : checkedOutToday
                        ? `Checked out at ${timeNow(checkoutTime)}`
                        : 'Not checked in yet'}
                  </div>
                </div>
                <button className="btn" onClick={toggleAttendance}>
                  {checkedIn ? 'Check out' : 'Check in'}
                </button>
              </div>
              <ProgressBar percent={workProgress.percent} />
              <div className="stat-note" style={{ marginTop: 8 }}>
                Worked today: <b>{workProgress.formattedWorked}</b> · Target working day: 8 hours (
                {workProgress.percent}%)
              </div>
            </div>

            {upcomingCard}
          </div>

          <div className="grid two" style={{ marginTop: 16 }}>
            {tasksCard}

            {role === ROLES.ADMIN && (
              <div className="card">
                <div className="section-head">
                  <h2>Team activity</h2>
                  <Pill tone="green">Live demo</Pill>
                </div>
                {INITIAL_TEAM_ACTIVITY.map((act) => (
                  <div className="activity" key={act.title}>
                    <div className="mini-avatar">{act.initials}</div>
                    <div className="activity-main">
                      <b>{act.title}</b>
                      <small>{act.detail}</small>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {taskModalOpen && <CreateTaskModal onClose={() => setTaskModalOpen(false)} />}
    </div>
  );
}
