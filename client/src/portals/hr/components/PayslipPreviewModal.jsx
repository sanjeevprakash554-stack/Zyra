import { Printer } from 'lucide-react';
import { BRAND } from '../../../config/brand';
import { formatINR } from '../../../utils/payroll';
import Modal from '../../../components/ui/Modal';

export default function PayslipPreviewModal({ slip, onClose }) {
  if (!slip) return null;

  return (
    <Modal title={`Payslip · ${slip.monthLabel || 'Current Cycle'}`} onClose={onClose} wide>
      <div className="letter-box">
        <div className="section-head" style={{ marginBottom: 8 }}>
          <div>
            <h3>{BRAND.NAME}</h3>
            <div className="muted">Monthly Salary Statement</div>
          </div>
          <b>{slip.monthLabel || 'Current Month'}</b>
        </div>

        <div className="letter-meta">
          <div>
            <span className="muted">Employee</span>
            <div>
              <b>{slip.employeeName}</b> ({slip.employeeCode || '—'})
            </div>
          </div>
          <div>
            <span className="muted">Department &amp; Role</span>
            <div>
              <b>{slip.department || 'General'}</b> · {slip.jobTitle || 'Employee'}
            </div>
          </div>
          <div>
            <span className="muted">Attendance Breakdown</span>
            <div>
              Present: {slip.presentDays} · Paid Leave: {slip.paidLeaves} · Holidays: {slip.holidays} · Half: {slip.halfDays}
            </div>
          </div>
          <div>
            <span className="muted">Total Payable Days</span>
            <div>
              <b>{slip.payableDays} days</b>
            </div>
          </div>
        </div>

        <div className="grid two">
          <div>
            <h4 style={{ margin: '0 0 8px' }}>Earnings</h4>
            <div className="activity">
              <div className="activity-main">Monthly Base Salary</div>
              <b>{formatINR(slip.monthlySalary)}</b>
            </div>
            <div className="activity">
              <div className="activity-main">Earned Gross Salary</div>
              <b>{formatINR(slip.grossSalary)}</b>
            </div>
          </div>

          <div>
            <h4 style={{ margin: '0 0 8px' }}>Deductions</h4>
            <div className="activity">
              <div className="activity-main">Provident Fund (PF)</div>
              <b>{formatINR(slip.pfDeduction)}</b>
            </div>
            <div className="activity">
              <div className="activity-main">Tax / TDS</div>
              <b>{formatINR(slip.taxDeduction)}</b>
            </div>
            <div className="activity">
              <div className="activity-main">Other Deductions</div>
              <b>{formatINR(slip.otherDeduction)}</b>
            </div>
          </div>
        </div>

        <div className="letter-meta" style={{ marginBottom: 0 }}>
          <div>
            <span className="muted">Total Deductions</span>
            <div>
              <b>{formatINR(slip.totalDeductions)}</b>
            </div>
          </div>
          <div>
            <span className="muted">Net Payable Salary</span>
            <div style={{ fontSize: 18 }}>
              <b>{formatINR(slip.netSalary)}</b>
            </div>
          </div>
        </div>
      </div>

      <div className="modal-actions">
        <button type="button" className="btn secondary" onClick={onClose}>
          Close
        </button>
        <button type="button" className="btn" onClick={() => window.print()}>
          <Printer size={15} /> Print / Save PDF
        </button>
      </div>
    </Modal>
  );
}
