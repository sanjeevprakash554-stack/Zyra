import { useWorkspace } from '../../../context/WorkspaceContext';
import Pill from '../../../components/ui/Pill';
import ProgressBar from '../../../components/ui/ProgressBar';

export default function ReportsPage() {
  const { tasks } = useWorkspace();

  const done = tasks.filter((t) => t.status === 'Completed').length;
  const open = tasks.length - done;
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;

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
          <div className="stat-value">92%</div>
          <div className="muted">Average attendance rate · sample data</div>
          <ProgressBar percent={92} />
          <div className="activity">
            <div className="activity-main">
              <b>Present days</b>
              <small>Based on demo team records</small>
            </div>
            <b>18 / 22</b>
          </div>
          <div className="activity">
            <div className="activity-main">
              <b>Pending attendance corrections</b>
            </div>
            <b>2</b>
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
