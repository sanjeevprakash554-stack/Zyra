import { useState } from 'react';
import { ENV } from '../../../config/env';
import { calculateGrossSalary, calculatePayableDays, formatINR } from '../../../utils/payroll';
import { useWorkspace } from '../../../context/WorkspaceContext';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';

export default function MyPayslipPage() {
  const { staff, submitResignation } = useWorkspace();
  const [lastDay, setLastDay] = useState('');

  const me = staff[0];

  function handleResign() {
    if (submitResignation(lastDay)) {
      setLastDay('');
    }
  }

  return (
    <div>
      <div className="toolbar">
        <label style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span>Resigning? Last working day</span>
          <input type="date" value={lastDay} onChange={(e) => setLastDay(e.target.value)} />
        </label>
        <button className="btn secondary" onClick={handleResign}>
          Submit resignation
        </button>
        {me?.req && <Pill tone="orange">Resignation requested: {me.req}</Pill>}
      </div>

      <div className="welcome">
        <div>
          <h1>My payslip</h1>
          <div className="muted">Sample month, {ENV.WORKING_DAYS_PER_MONTH} working days</div>
        </div>
      </div>

      <div className="card">
        <DataTable headers={['Employee', 'Payable days', 'Monthly salary', 'Gross salary']}>
          {me && (
            <tr>
              <td>
                <b>{me.n}</b>
              </td>
              <td>{calculatePayableDays(me)}</td>
              <td>{formatINR(me.s)}</td>
              <td>
                <b>{formatINR(calculateGrossSalary(me))}</b>
              </td>
            </tr>
          )}
        </DataTable>
      </div>
    </div>
  );
}
