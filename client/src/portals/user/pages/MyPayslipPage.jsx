import { useState } from 'react';
import { FileText, Printer } from 'lucide-react';
import { BRAND } from '../../../config/brand';
import { ENV } from '../../../config/env';
import {
  calculateGrossSalary,
  calculateNetSalary,
  calculatePayableDays,
  calculateTotalDeductions,
  formatINR,
} from '../../../utils/payroll';
import { useAuth } from '../../../context/AuthContext';
import { useWorkspace } from '../../../context/WorkspaceContext';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';
import Modal from '../../../components/ui/Modal';
import PayslipPreviewModal from '../../hr/components/PayslipPreviewModal';

export default function MyPayslipPage() {
  const { user } = useAuth();
  const { staff, payslips, submitResignation } = useWorkspace();
  const [lastDay, setLastDay] = useState('');
  const [exitReason, setExitReason] = useState('');
  const [previewSlip, setPreviewSlip] = useState(null);
  const [relievingOpen, setRelievingOpen] = useState(false);

  const me = staff.find((s) => s.n === user?.fullName || s.id === user?.id) || staff[0];
  const myPayslips = payslips.filter((p) => p.employeeName === me?.n || p.userId === me?.id);

  async function handleResign(e) {
    e.preventDefault();
    if (await submitResignation(lastDay, exitReason)) {
      setLastDay('');
      setExitReason('');
    }
  }

  const liveSlip = me
    ? {
        employeeName: me.n,
        employeeCode: me.employeeCode,
        department: me.department || user?.department,
        jobTitle: me.jobTitle || user?.jobTitle,
        monthLabel: `Current Cycle (${ENV.WORKING_DAYS_PER_MONTH} days)`,
        presentDays: me.p,
        paidLeaves: me.l,
        holidays: me.h,
        halfDays: me.half,
        payableDays: calculatePayableDays(me),
        monthlySalary: me.s,
        grossSalary: calculateGrossSalary(me),
        pfDeduction: me.pf || 0,
        taxDeduction: me.tax || 0,
        otherDeduction: me.otherDed || 0,
        totalDeductions: calculateTotalDeductions(me),
        netSalary: calculateNetSalary(me),
      }
    : null;

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>My payslips &amp; exit</h1>
          <div className="muted">
            View salary breakdown, deductions, monthly payslips, and resignation status.
          </div>
        </div>
        {me?.x && (
          <button type="button" className="btn" onClick={() => setRelievingOpen(true)}>
            <FileText size={15} /> Relieving letter
          </button>
        )}
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="section-head">
          <h2>Current cycle payslip</h2>
          {liveSlip && (
            <button type="button" className="btn small soft" onClick={() => setPreviewSlip(liveSlip)}>
              <Printer size={13} /> Print / PDF
            </button>
          )}
        </div>
        <DataTable headers={['Employee', 'Payable days', 'Base salary', 'Gross', 'Deductions', 'Net salary']}>
          {me && (
            <tr>
              <td>
                <b>{me.n}</b>
              </td>
              <td>{calculatePayableDays(me)}</td>
              <td>{formatINR(me.s)}</td>
              <td>{formatINR(calculateGrossSalary(me))}</td>
              <td>{formatINR(calculateTotalDeductions(me))}</td>
              <td>
                <b>{formatINR(calculateNetSalary(me))}</b>
              </td>
            </tr>
          )}
        </DataTable>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="section-head">
          <h2>Payslip history</h2>
          <Pill tone="blue">{myPayslips.length} saved</Pill>
        </div>
        <DataTable headers={['Month', 'Payable days', 'Gross', 'Deductions', 'Net pay', 'Action']}>
          {myPayslips.length ? (
            myPayslips.map((slip) => (
              <tr key={slip.id}>
                <td>
                  <b>{slip.monthLabel}</b>
                </td>
                <td>{slip.payableDays}</td>
                <td>{formatINR(slip.grossSalary)}</td>
                <td>{formatINR(slip.totalDeductions)}</td>
                <td>
                  <b>{formatINR(slip.netSalary)}</b>
                </td>
                <td>
                  <button className="btn small soft" onClick={() => setPreviewSlip(slip)}>
                    View / PDF
                  </button>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={6} className="muted">
                No historical payslips published yet.
              </td>
            </tr>
          )}
        </DataTable>
      </div>

      <div className="card">
        <div className="section-head">
          <h2>Resignation &amp; exit</h2>
          {me?.req && <Pill tone="orange">Requested: {me.req}</Pill>}
          {me?.x && <Pill tone="green">Exit approved: {me.x}</Pill>}
        </div>

        <form onSubmit={handleResign} className="grid two">
          <div className="field">
            <label>Last working day</label>
            <input type="date" value={lastDay} onChange={(e) => setLastDay(e.target.value)} />
          </div>
          <div className="field">
            <label>Reason (optional)</label>
            <input
              value={exitReason}
              onChange={(e) => setExitReason(e.target.value)}
              placeholder="e.g. Career growth, relocation"
            />
          </div>
          <div>
            <button type="submit" className="btn secondary">
              Submit resignation
            </button>
          </div>
        </form>
      </div>

      {previewSlip && <PayslipPreviewModal slip={previewSlip} onClose={() => setPreviewSlip(null)} />}

      {relievingOpen && me && (
        <Modal title="Relieving & Experience Letter" onClose={() => setRelievingOpen(false)} wide>
          <div className="letter-box">
            <h3>{BRAND.NAME}</h3>
            <div className="muted" style={{ marginBottom: 16 }}>
              Relieving &amp; Experience Certificate
            </div>
            <p>
              This is to certify that <b>{me.n}</b> (Employee ID: <b>{me.employeeCode || '—'}</b>) was
              employed with <b>{BRAND.NAME}</b> as <b>{me.jobTitle || 'Employee'}</b> in the{' '}
              <b>{me.department || 'General'}</b> department from <b>{me.j || '—'}</b> to{' '}
              <b>{me.x}</b>.
            </p>
            <p>
              Their resignation has been accepted, handover formalities are completed, and Full &amp;
              Final settlement ({me.fnfSettled ? `Settled · ${formatINR(me.fnfAmount)}` : 'In process'})
              has been recorded.
            </p>
            <p style={{ marginBottom: 0 }}>We wish them success in their future endeavors.</p>
          </div>
          <div className="modal-actions">
            <button className="btn secondary" onClick={() => setRelievingOpen(false)}>
              Close
            </button>
            <button className="btn" onClick={() => window.print()}>
              <Printer size={15} /> Print / Save PDF
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
