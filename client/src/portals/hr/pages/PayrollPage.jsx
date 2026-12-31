import { useEffect, useState } from 'react';
import { FileSpreadsheet, Printer } from 'lucide-react';
import { ENV } from '../../../config/env';
import {
  calculateGrossSalary,
  calculateNetSalary,
  calculatePayableDays,
  calculateTotalDeductions,
  formatINR,
} from '../../../utils/payroll';
import { useWorkspace } from '../../../context/WorkspaceContext';
import DataTable from '../../../components/ui/DataTable';
import Modal from '../../../components/ui/Modal';
import Pill from '../../../components/ui/Pill';
import PayslipPreviewModal from '../components/PayslipPreviewModal';

export default function PayrollPage() {
  const {
    staff,
    payslips,
    updatePayrollMember,
    generateMonthlyPayslips,
    refreshWorkspace,
  } = useWorkspace();

  useEffect(() => {
    refreshWorkspace();
  }, [refreshWorkspace]);

  const [editingMember, setEditingMember] = useState(null);
  const [salary, setSalary] = useState('');
  const [present, setPresent] = useState('');
  const [paidLeave, setPaidLeave] = useState('');
  const [holidays, setHolidays] = useState('');
  const [halfDays, setHalfDays] = useState('');
  const [pf, setPf] = useState('');
  const [tax, setTax] = useState('');
  const [otherDed, setOtherDed] = useState('');

  const [genMonth, setGenMonth] = useState('12');
  const [genYear, setGenYear] = useState('2026');
  const [previewSlip, setPreviewSlip] = useState(null);

  function openEdit(member) {
    setEditingMember(member);
    setSalary(String(member.s || 0));
    setPresent(String(member.p || 0));
    setPaidLeave(String(member.l || 0));
    setHolidays(String(member.h || 0));
    setHalfDays(String(member.half || 0));
    setPf(String(member.pf || 0));
    setTax(String(member.tax || 0));
    setOtherDed(String(member.otherDed || 0));
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!editingMember) return;
    await updatePayrollMember(editingMember.id, {
      monthlySalary: Number(salary) || 0,
      presentDays: Number(present) || 0,
      paidLeaves: Number(paidLeave) || 0,
      holidays: Number(holidays) || 0,
      halfDays: Number(halfDays) || 0,
      pfDeduction: Number(pf) || 0,
      taxDeduction: Number(tax) || 0,
      otherDeduction: Number(otherDed) || 0,
    });
    setEditingMember(null);
  }

  function buildLiveSlip(member) {
    return {
      employeeName: member.n,
      employeeCode: member.employeeCode,
      department: member.department,
      jobTitle: member.jobTitle,
      monthLabel: 'Current Payroll Cycle',
      presentDays: member.p,
      paidLeaves: member.l,
      holidays: member.h,
      halfDays: member.half,
      payableDays: calculatePayableDays(member),
      monthlySalary: member.s,
      grossSalary: calculateGrossSalary(member),
      pfDeduction: member.pf || 0,
      taxDeduction: member.tax || 0,
      otherDeduction: member.otherDed || 0,
      totalDeductions: calculateTotalDeductions(member),
      netSalary: calculateNetSalary(member),
    };
  }

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>Payroll &amp; payslips</h1>
          <div className="muted">
            Gross = salary ÷ {ENV.WORKING_DAYS_PER_MONTH} × payable days. Net = Gross − (PF + Tax + Other).
          </div>
        </div>
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <select value={genMonth} onChange={(e) => setGenMonth(e.target.value)}>
            <option value="11">Nov</option>
            <option value="12">Dec</option>
            <option value="1">Jan</option>
          </select>
          <select value={genYear} onChange={(e) => setGenYear(e.target.value)}>
            <option value="2026">2026</option>
            <option value="2027">2027</option>
          </select>
          <button
            type="button"
            className="btn"
            onClick={() => generateMonthlyPayslips({ month: Number(genMonth), year: Number(genYear) })}
          >
            <FileSpreadsheet size={15} /> Generate payslips
          </button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="section-head">
          <h2>Active salary &amp; deductions sheet</h2>
          <Pill tone="green">Auto-synced</Pill>
        </div>
        <DataTable
          headers={[
            'Employee',
            'Payable days',
            'Base salary',
            'Gross',
            'Deductions',
            'Net salary',
            'Action',
          ]}
        >
          {staff.map((member) => (
            <tr key={member.id}>
              <td>
                <b>{member.n}</b>
                <div className="muted" style={{ fontSize: 12 }}>
                  {member.employeeCode || '—'} · P:{member.p} L:{member.l} H:{member.h}
                </div>
              </td>
              <td>{calculatePayableDays(member)}</td>
              <td>{formatINR(member.s)}</td>
              <td>{formatINR(calculateGrossSalary(member))}</td>
              <td>{formatINR(calculateTotalDeductions(member))}</td>
              <td>
                <b>{formatINR(calculateNetSalary(member))}</b>
              </td>
              <td>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className="btn small soft" onClick={() => openEdit(member)}>
                    Edit
                  </button>
                  <button
                    className="btn small secondary"
                    onClick={() => setPreviewSlip(buildLiveSlip(member))}
                  >
                    <Printer size={13} /> Slip
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <div className="card">
        <div className="section-head">
          <h2>Published monthly payslips</h2>
          <Pill tone="blue">{payslips.length} generated</Pill>
        </div>
        <DataTable headers={['Employee', 'Month', 'Payable', 'Gross', 'Deductions', 'Net pay', 'Action']}>
          {payslips.length ? (
            payslips.map((slip) => (
              <tr key={slip.id}>
                <td>
                  <b>{slip.employeeName}</b>
                </td>
                <td>{slip.monthLabel}</td>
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
              <td colSpan={7} className="muted">
                No monthly payslips generated yet. Click &ldquo;Generate payslips&rdquo; above.
              </td>
            </tr>
          )}
        </DataTable>
      </div>

      {editingMember && (
        <Modal title={`Update payroll · ${editingMember.n}`} onClose={() => setEditingMember(null)}>
          <form onSubmit={handleSave}>
            <div className="field">
              <label>Monthly salary (₹)</label>
              <input
                type="number"
                min="0"
                value={salary}
                onChange={(e) => setSalary(e.target.value)}
              />
            </div>
            <div className="grid two">
              <div className="field">
                <label>Present days</label>
                <input
                  type="number"
                  min="0"
                  value={present}
                  onChange={(e) => setPresent(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Paid leave</label>
                <input
                  type="number"
                  min="0"
                  value={paidLeave}
                  onChange={(e) => setPaidLeave(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Holidays</label>
                <input
                  type="number"
                  min="0"
                  value={holidays}
                  onChange={(e) => setHolidays(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Half days</label>
                <input
                  type="number"
                  min="0"
                  value={halfDays}
                  onChange={(e) => setHalfDays(e.target.value)}
                />
              </div>
            </div>

            <div className="grid three">
              <div className="field">
                <label>PF deduction (₹)</label>
                <input type="number" min="0" value={pf} onChange={(e) => setPf(e.target.value)} />
              </div>
              <div className="field">
                <label>Tax / TDS (₹)</label>
                <input type="number" min="0" value={tax} onChange={(e) => setTax(e.target.value)} />
              </div>
              <div className="field">
                <label>Other ded. (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={otherDed}
                  onChange={(e) => setOtherDed(e.target.value)}
                />
              </div>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn secondary"
                onClick={() => setEditingMember(null)}
              >
                Cancel
              </button>
              <button type="submit" className="btn">
                Save changes
              </button>
            </div>
          </form>
        </Modal>
      )}

      {previewSlip && <PayslipPreviewModal slip={previewSlip} onClose={() => setPreviewSlip(null)} />}
    </div>
  );
}
