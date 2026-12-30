import { calculatePayableDays } from '../../../utils/payroll';
import { generateSampleMonthlyAttendance } from '../../../utils/dateTime';
import Modal from '../../../components/ui/Modal';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';

export default function AttendanceHistoryModal({ member, onClose }) {
  const payable = calculatePayableDays(member);
  const dailyRows = payable ? generateSampleMonthlyAttendance(member) : [];

  return (
    <Modal wide onClose={onClose}>
      {!payable ? (
        <>
          <h2>{member.n}</h2>
          <p className="muted">No attendance recorded yet.</p>
        </>
      ) : (
        <>
          <h2>{member.n}: January 2027 (sample)</h2>
          <div className="card" style={{ marginBottom: 16 }}>
            <DataTable
              headers={['Present', 'Paid leave', 'Holidays', 'Half days', 'Payable days']}
            >
              <tr>
                <td>{member.p}</td>
                <td>{member.l}</td>
                <td>{member.h}</td>
                <td>{member.half}</td>
                <td>
                  <b>{payable}</b>
                </td>
              </tr>
            </DataTable>
          </div>

          <div className="card">
            <DataTable headers={['Date', 'Day', 'Status']}>
              {dailyRows.map((r) => (
                <tr key={r.date}>
                  <td>{r.date}</td>
                  <td>{r.day}</td>
                  <td>
                    <Pill tone={r.tone}>{r.status}</Pill>
                  </td>
                </tr>
              ))}
            </DataTable>
          </div>
        </>
      )}

      <div className="modal-actions">
        <button className="btn secondary" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  );
}
