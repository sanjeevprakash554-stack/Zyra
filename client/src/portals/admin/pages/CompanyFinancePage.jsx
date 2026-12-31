import { formatINR } from '../../../utils/payroll';
import { useWorkspace } from '../../../context/WorkspaceContext';
import StatCard from '../../../components/ui/StatCard';

export default function CompanyFinancePage() {
  const { projects } = useWorkspace();
  const allMilestones = projects.flatMap((p) => p.m);
  const sum = (fn) => allMilestones.filter(fn).reduce((a, m) => a + m.amount, 0);

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>Company finance</h1>
          <div className="muted">Totals across all projects (MD view)</div>
        </div>
      </div>

      <div className="grid stats">
        <StatCard label="Contract value" value={formatINR(sum(() => true))} />
        <StatCard label="Received" value={formatINR(sum((m) => m.status === 'Paid'))} />
        <StatCard label="Pending" value={formatINR(sum((m) => m.status !== 'Paid'))} />
        <StatCard label="Overdue" value={formatINR(sum((m) => m.status === 'Overdue'))} />
      </div>
    </div>
  );
}
