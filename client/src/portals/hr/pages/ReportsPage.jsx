import { useWorkspace } from '../../../context/WorkspaceContext';
import Pill from '../../../components/ui/Pill';
import ProgressBar from '../../../components/ui/ProgressBar';

export default function ReportsPage() {
  const { tasks, staff, leaves, reportMetrics } = useWorkspace();

  const done = reportMetrics?.tasksCompleted ?? tasks.filter((t) => t.status === 'Completed').length;
  const open = reportMetrics?.tasksOpen ?? tasks.length - done;
  const pct =
    reportMetrics?.completionPercent ??
    (tasks.length ? Math.round((done / tasks.length) * 100) : 0);

  const totalTeam = reportMetrics?.employeesTotal ?? staff.length;
  const activeTeam = reportMetrics?.presentTotal ?? staff.length;
  const attendancePct = totalTeam ? Math.round((activeTeam / totalTeam) * 100) : 0;
  const pendingLeaves = leaves.filter((l) => l.status === 'Pending').length;

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>Reports</h1>
          <div className="muted">A quick snapshot of attendance and task delivery.</div>
        </div>
        <button className="btn secondary" onClick={() => window.print()}>
          Print report
        </button>
      </div>

      <div className="grid two">
        <div className="card">
          <div className="section-head">
            <h2>Attendance overview</h2>
            <Pill tone="green">This month</Pill>
          </div>
          <div className="stat-value">{attendancePct}%</div>
          <div className="muted">Active workforce rate</div>
          <ProgressBar percent={attendancePct} />
          <div className="activity">
            <div className="activity-main">
              <b>Active employees</b>
              <small>Synced from workspace records</small>
            </div>
            <b>
              {activeTeam} / {totalTeam}
            </b>
          </div>
          <div className="activity">
            <div className="activity-main">
              <b>Pending leave requests</b>
            </div>
            <b>{pendingLeaves}</b>
          </div>
        </div>

        <div className="card">
          <div className="section-head">
            <h2>Task completion</h2>
            <Pill tone="blue">All projects</Pill>
          </div>
          <div className="stat-value">{pct}%</div>
          <div className="muted">Tasks marked completed</div>
          <ProgressBar percent={pct} />
          <div className="activity">
            <div className="activity-main">
              <b>Completed</b>
            </div>
            <b>{done}</b>
          </div>
          <div className="activity">
            <div className="activity-main">
              <b>Still open</b>
            </div>
            <b>{open}</b>
          </div>
        </div>
      </div>

      <p className="footer-note">
        Reports are calculated from workspace records and can be printed directly.
      </p>
    </div>
  );
}
