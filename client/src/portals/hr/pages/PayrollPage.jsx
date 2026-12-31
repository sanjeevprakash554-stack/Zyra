import { useEffect, useState } from 'react';
import { ENV } from '../../../config/env';
import { calculateGrossSalary, calculatePayableDays, formatINR } from '../../../utils/payroll';
import { useWorkspace } from '../../../context/WorkspaceContext';
import DataTable from '../../../components/ui/DataTable';
import Modal from '../../../components/ui/Modal';
import Pill from '../../../components/ui/Pill';

export default function PayrollPage() {
  const { staff, updatePayrollMember, refreshWorkspace } = useWorkspace();

  useEffect(() => {
    refreshWorkspace();
  }, [refreshWorkspace]);
  const [editingMember, setEditingMember] = useState(null);
  const [salary, setSalary] = useState('');
  const [present, setPresent] = useState('');
  const [paidLeave, setPaidLeave] = useState('');
  const [holidays, setHolidays] = useState('');
  const [halfDays, setHalfDays] = useState('');

  function openEdit(member) {
    setEditingMember(member);
    setSalary(String(member.s || 0));
    setPresent(String(member.p || 0));
    setPaidLeave(String(member.l || 0));
    setHolidays(String(member.h || 0));
    setHalfDays(String(member.half || 0));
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
    });
    setEditingMember(null);
  }

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>Payroll</h1>
          <div className="muted">
            Auto-synced with attendance check-ins & approved leaves. Gross = salary ÷{' '}
            {ENV.WORKING_DAYS_PER_MONTH} × payable days.
          </div>
        </div>
        <Pill tone="green">Auto-synced</Pill>
      </div>

      <div className="card">
        <DataTable
          headers={[
            'Employee',
            'Present',
            'Paid leave',
            'Holidays',
            'Half days',
            'Payable',
            'Salary',
            'Gross',
            'Action',
          ]}
        >
          {staff.map((member) => (
            <tr key={member.id}>
              <td>
                <b>{member.n}</b>
              </td>
              <td>{member.p}</td>
              <td>{member.l}</td>
              <td>{member.h}</td>
              <td>{member.half}</td>
              <td>{calculatePayableDays(member)}</td>
              <td>{formatINR(member.s)}</td>
              <td>
                <b>{formatINR(calculateGrossSalary(member))}</b>
              </td>
              <td>
                <button className="btn small soft" onClick={() => openEdit(member)}>
                  Edit
                </button>
              </td>
            </tr>
          ))}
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
    </div>
  );
}
